import { safePush } from './push.server';
import { NextResponse, type NextRequest } from '@/lib/next-shims/server';
import { randomBytes } from 'node:crypto';
import { cookies } from '@/lib/next-shims/headers';
import { and, eq, inArray, ne, desc, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as s from '@/db/schema';
import { ensureSeeded } from '@/lib/seed';
import { createAuthAccount, deleteAuthAccount, getCurrentUser, type CurrentUser } from '@/lib/auth';
import { calculateTable, playerStats } from '@/lib/stats';
import { handleSocial } from '@/lib/social-api';
import type { Snapshot } from '@/lib/data';
import { scheduleDate, scheduleTime, roundDate } from '@/lib/match-schedule';

type Payload = Record<string, unknown>;
function text(p: Payload, key: string, max = 500, required = true) { const v = p[key]; if (v === undefined || v === null || v === '') { if (required) throw new Error('يرجى إكمال الحقل المطلوب: ' + key); return ''; } if (typeof v !== 'string' || v.length > max) throw new Error('قيمة غير صالحة أو طويلة جداً: ' + key); const result = v.trim(); if (required && !result) throw new Error('يرجى إكمال الحقل المطلوب'); return result; }
function num(p: Payload, key: string, min: number = 0, max: number = 100000) { const v = Number(p[key]); if (!Number.isInteger(v) || v < min || v > max) throw new Error('يرجى إدخال رقم صحيح: ' + key); return v; }
function ids(p: Payload, key: string, max = 100) { if (!Array.isArray(p[key]) || p[key].some(v => !Number.isInteger(v) || v < 1)) throw new Error('اختيارات غير صالحة'); return [...new Set(p[key] as number[])]; }
function mediaUrl(value: string) {
  if (!value) return '';
  if (!/^(https?:\/\/|\/|data:(image\/(png|jpeg|jpg|webp|gif)|video\/(mp4|webm|quicktime|mov));base64,)/i.test(value)) {
    throw new Error('رابط الصورة أو الفيديو غير صالح');
  }
  return value;
}
const attempts = new Map<string, { count: number; at: number }>();

async function voter() { const jar = await cookies(); let token = jar.get('manar_voter')?.value; if (!token) { token = randomBytes(24).toString('hex'); jar.set('manar_voter', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false', maxAge: 31536000, path: '/' }); } return token; }
async function advanceMatch(matchId: number) {
  const [m] = await db.select().from(s.matches).where(eq(s.matches.id, matchId));
  if (!m || m.status !== 'finished' || !m.tournamentId) return;
  const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, m.tournamentId));
  if (!t || t.format === 'league') return;
  const all = await db.select().from(s.matches).where(eq(s.matches.tournamentId, t.id));
  const teamList = await db.select().from(s.teams);
  if (t.format === 'groups' && m.stage === 'group') {
    const groups = ['المجموعة الأولى', 'المجموعة الثانية'];
    const complete = groups.every(g => all.filter(x => x.stage === 'group' && x.group === g).every(x => x.status === 'finished'));
    if (complete) for (let i = 0; i < 2; i++) {
      const tables = groups.map(g => calculateTable(all, teamList, t.id, g));
      const [topA, secondA] = tables[0] || [], [topB, secondB] = tables[1] || [];
      if (!topA || !secondA || !topB || !secondB) continue;
      const semi1 = all.find(x => x.stage === 'knockout' && x.bracketSlot === 1);
      const semi2 = all.find(x => x.stage === 'knockout' && x.bracketSlot === 2);
      if (semi1 && (!semi1.homeId || !semi1.awayId)) await db.update(s.matches).set({ homeId: topA.teamId, awayId: secondB.teamId }).where(eq(s.matches.id, semi1.id));
      if (semi2 && (!semi2.homeId || !semi2.awayId)) await db.update(s.matches).set({ homeId: topB.teamId, awayId: secondA.teamId }).where(eq(s.matches.id, semi2.id));
    }
  }
  if (m.stage === 'knockout' && m.bracketSlot) {
    const winnerId = m.homeScore > m.awayScore ? m.homeId : m.homeScore < m.awayScore ? m.awayId : (m.penaltyHome ?? 0) > (m.penaltyAway ?? 0) ? m.homeId : m.awayId;
    if (m.bracketSlot === 1 || m.bracketSlot === 2) {
      const finalMatch = all.find(x => x.stage === 'final');
      if (finalMatch) {
        const update = m.bracketSlot === 1 ? { homeId: winnerId } : { awayId: winnerId };
        await db.update(s.matches).set(update).where(eq(s.matches.id, finalMatch.id));
      }
    }
  }
}
export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    await ensureSeeded();
    const body = await req.json().catch(() => ({}));
    const action = text(body, 'action');
    const p = (body.payload || {}) as Payload;
    const me = await getCurrentUser();
    const superAdmin = me?.role === 'super';
    if (me?.banned && action !== 'logout') throw new Error('تم حظر هذا الحساب من قِبل إدارة المنصة');

    const can = (permission: string) => superAdmin || Boolean(me?.permissions?.[permission]);
    const allow = (permission: string | string[]) => {
      const perms = Array.isArray(permission) ? permission : [permission];
      if (!superAdmin && !perms.some(perm => me?.permissions?.[perm])) {
        throw new Error('لا تملك الصلاحية لتنفيذ هذا الإجراء');
      }
    };
    const requireSuper = () => { if (!superAdmin) throw new Error('هذا الإجراء متاح لمدير المنصة فقط'); };
    const ownedTeam = (teamId: number) => {
      if (superAdmin) return;
      if (me?.role !== 'team' || me.teamId !== teamId) throw new Error('يمكنك إدارة فريقك المخصص فقط');
    };

    const findTeam = async (id: number) => {
      const [team] = await db.select().from(s.teams).where(eq(s.teams.id, id));
      if (!team) throw new Error('الفريق غير موجود');
      return team;
    };
    const findMatch = async (id: number) => {
      const [match] = await db.select().from(s.matches).where(eq(s.matches.id, id));
      if (!match) throw new Error('المباراة غير موجودة');
      return match;
    };
    const findPlayer = async (id: number) => {
      const [player] = await db.select().from(s.players).where(eq(s.players.id, id));
      if (!player) throw new Error('اللاعب غير موجود');
      return player;
    };
    const canOfficiate = async (matchId: number) => {
      if (superAdmin) return true;
      if (me?.role !== 'referee') return false;
      const match = await findMatch(matchId);
      return match.refereeId === me.id;
    };

    const matchTitle = async (m: typeof s.matches.$inferSelect) => {
      const [home, away] = await Promise.all([findTeam(m.homeId), findTeam(m.awayId)]);
      return `${home.name} ${m.homeScore} : ${m.awayScore} ${away.name}`;
    };

    const broadcastMatch = async (matchId: number, bodyText: string) => {
      const targetMatch = await findMatch(matchId);
      const [allUsers, t1, t2] = await Promise.all([
        db.select({ id: s.users.id }).from(s.users),
        findTeam(targetMatch.homeId),
        findTeam(targetMatch.awayId),
      ]);
      if (!allUsers.length) return;
      await db.insert(s.notifications).values(
        allUsers.map(u => ({
          userId: u.id,
          kind: 'match',
          text: `${t1.name} × ${t2.name}: ${bodyText}`,
          href: `/matches/${targetMatch.id}`,
        }))
      );
    };

    const result: Record<string, unknown> = {};

    const socialRes = await handleSocial(action, p, me, req);
    if (socialRes) return socialRes;

    switch (action) {
      case 'setup': {
        const [existing] = await db.select({ count: sql<number>`count(*)` }).from(s.users);
        if (Number(existing?.count || 0) > 0) throw new Error('الموقع مُطلق مسبقاً. سجل الدخول بالحساب المعتمد.');
        const email = text(p, 'email', 120).toLowerCase();
        const password = text(p, 'password', 100);
        const name = text(p, 'name', 80);
        const authUser = await createAuthAccount(email, password, { name, role: 'super' });
        await db.insert(s.users).values({
          authId: authUser.id,
          email,
          name,
          username: email.split('@')[0].slice(0, 30),
          role: 'super',
          verified: true,
          verifiedNote: 'مدير المنصة ومؤسسها الأول',
          verifiedAt: new Date(),
        });
        break;
      }
      case 'user.invite': {
        requireSuper();
        const email = text(p, 'email', 120).toLowerCase();
        const password = text(p, 'password', 100);
        const name = text(p, 'name', 80);
        const role = text(p, 'role', 20);
        if (!['team', 'referee', 'viewer'].includes(role)) throw new Error('نوع الحساب غير صالح');
        const teamId = role === 'team' ? num(p, 'teamId') : null;
        if (role === 'team' && !teamId) throw new Error('يرجى اختيار الفريق التابع لهذا الحساب');
        if (teamId) await findTeam(teamId);
        const authUser = await createAuthAccount(email, password, { name, role });
        await db.insert(s.users).values({
          authId: authUser.id,
          email,
          name,
          username: email.split('@')[0].slice(0, 30),
          role,
          teamId,
          verified: role === 'team' || role === 'referee',
          verifiedNote: role === 'team' ? 'إداري فريق معتمد' : role === 'referee' ? 'حكم معتمد بالرابطة' : '',
          verifiedAt: role === 'team' || role === 'referee' ? new Date() : null,
        });
        break;
      }
      case 'user.delete': {
        requireSuper();
        const id = num(p, 'id');
        const [target] = await db.select().from(s.users).where(eq(s.users.id, id));
        if (!target) throw new Error('المستخدم غير موجود');
        if (target.id === me?.id) throw new Error('لا يمكنك حذف حسابك الحالي');
        if (target.authId) await deleteAuthAccount(target.authId);
        await db.delete(s.users).where(eq(s.users.id, id));
        break;
      }
      case 'user.updateRole': {
        requireSuper();
        const id = num(p, 'id');
        const [target] = await db.select().from(s.users).where(eq(s.users.id, id));
        if (!target) throw new Error('المستخدم غير موجود');
        if (target.id === me?.id) throw new Error('لا يمكنك تغيير دورك من هنا');
        const role = text(p, 'role', 20);
        if (!['super', 'team', 'referee', 'viewer'].includes(role)) throw new Error('نوع الحساب غير صالح');
        const teamId = role === 'team' ? num(p, 'teamId') : null;
        if (role === 'team' && !teamId) throw new Error('يرجى تحديد الفريق');
        await db.update(s.users).set({ role, teamId: role === 'team' ? teamId : null }).where(eq(s.users.id, id));
        break;
      }
      case 'user.updatePermissions': {
        requireSuper();
        const id = num(p, 'id');
        const [target] = await db.select().from(s.users).where(eq(s.users.id, id));
        if (!target) throw new Error('المستخدم غير موجود');
        const permissions = (p.permissions || {}) as Record<string, boolean>;
        await db.update(s.users).set({ permissions }).where(eq(s.users.id, id));
        break;
      }
      case 'user.updateBadge': {
        requireSuper();
        const id = num(p, 'id');
        const badge = text(p, 'badge', 60, false);
        const badgeTeamId = p.badgeTeamId ? num(p, 'badgeTeamId') : null;
        await db.update(s.users).set({ badge, badgeTeamId }).where(eq(s.users.id, id));
        break;
      }
      case 'user.verify': {
        allow('canVerifyBadges');
        const id = num(p, 'id');
        const verified = p.verified === true;
        const verifiedNote = text(p, 'verifiedNote', 200, false);
        await db.update(s.users).set({
          verified,
          verifiedNote,
          verifiedAt: verified ? new Date() : null,
          verifiedById: verified ? me?.id : null,
        }).where(eq(s.users.id, id));
        break;
      }
      case 'user.ban': {
        allow('canBanUsers');
        const id = num(p, 'id');
        const [target] = await db.select().from(s.users).where(eq(s.users.id, id));
        if (!target) throw new Error('المستخدم غير موجود');
        if (target.role === 'super') throw new Error('لا يمكن حظر مدير المنصة');
        const banned = p.banned === true;
        await db.update(s.users).set({ banned }).where(eq(s.users.id, id));
        break;
      }
      case 'poll.vote': {
        const pollId = num(p, 'pollId');
        const optionId = num(p, 'optionId');
        const voterToken = await voter();
        const [poll] = await db.select().from(s.polls).where(eq(s.polls.id, pollId));
        if (!poll || !poll.active) throw new Error('الاستفتاء غير متاح للتصويت');
        const [existing] = await db.select().from(s.pollVotes).where(and(eq(s.pollVotes.pollId, pollId), eq(s.pollVotes.voterToken, voterToken)));
        if (existing) throw new Error('لقد شاركت بصوتك في هذا الاستفتاء مسبقاً');
        await db.insert(s.pollVotes).values({ pollId, optionId, voterToken, userId: me?.id });
        const opts = (poll.options || []) as { id: number; label: string; votes: number }[];
        const nextOpts = opts.map(o => o.id === optionId ? { ...o, votes: (o.votes || 0) + 1 } : o);
        await db.update(s.polls).set({ options: nextOpts }).where(eq(s.polls.id, pollId));
        break;
      }
      case 'settings.save': {
        requireSuper();
        const branding = (p.branding || {}) as Record<string, unknown>;
        const moderation = (p.moderation || {}) as Record<string, unknown>;
        const [existing] = await db.select().from(s.siteSettings).limit(1);
        if (existing) {
          await db.update(s.siteSettings).set({ branding, moderation }).where(eq(s.siteSettings.id, existing.id));
        } else {
          await db.insert(s.siteSettings).values({ branding, moderation });
        }
        break;
      }
      case 'team.save': {
        const isNew = !p.id;
        if (isNew) requireSuper(); else ownedTeam(num(p, 'id'));
        const values = {
          name: text(p, 'name', 80),
          shortName: text(p, 'shortName', 20),
          neighborhood: text(p, 'neighborhood', 80),
          founded: num(p, 'founded', 1900, 2100),
          stadium: text(p, 'stadium', 100),
          manager: text(p, 'manager', 80),
          color: text(p, 'color', 20),
          awayColor: text(p, 'awayColor', 20),
          emblem: text(p, 'emblem', 30),
          bio: text(p, 'bio', 1000, false),
          logo: mediaUrl(text(p, 'logo', 3000000, false)),
          achievements: Array.isArray(p.achievements) ? p.achievements.map(a => String(a).slice(0, 100)) : [],
        };
        if (p.id) {
          await db.update(s.teams).set(values).where(eq(s.teams.id, num(p, 'id')));
        } else {
          const [team] = await db.insert(s.teams).values(values).returning();
          result.id = team.id;
        }
        break;
      }
      case 'team.delete': {
        requireSuper();
        await db.delete(s.teams).where(eq(s.teams.id, num(p, 'id')));
        break;
      }
      case 'player.save': {
        const teamId = num(p, 'teamId');
        ownedTeam(teamId);
        const playerName = text(p, 'name', 80).trim();
        const rawAge = p.age === '' || p.age === null || p.age === undefined ? 0 : Number(p.age);
        const age = Number.isInteger(rawAge) && rawAge >= 10 && rawAge <= 70 ? rawAge : 0;

        // فحص منع التكرار في الإضافة الفردية
        if (!p.id) {
          const normName = playerName
            .toLowerCase()
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/ؤ/g, 'و')
            .replace(/ئ/g, 'ي')
            .replace(/عبد\s+/g, 'عبد')
            .replace(/\s+/g, ' ')
            .trim();

          const existingInTeam = await db.select({ id: s.players.id, name: s.players.name }).from(s.players).where(eq(s.players.teamId, teamId));
          const isDupe = existingInTeam.some(pl => {
            const clean = pl.name
              .toLowerCase()
              .replace(/[\u064B-\u065F\u0670]/g, '')
              .replace(/[أإآ]/g, 'ا')
              .replace(/ة/g, 'ه')
              .replace(/ى/g, 'ي')
              .replace(/ؤ/g, 'و')
              .replace(/ئ/g, 'ي')
              .replace(/عبد\s+/g, 'عبد')
              .replace(/\s+/g, ' ')
              .trim();
            return clean === normName;
          });

          if (isDupe) {
            throw new Error(`يوجد لاعب مسجل مسبقاً بهذا الاسم في الفريق: (${playerName})`);
          }
        }

        const values = {
          name: playerName,
          teamId,
          number: num(p, 'number', 0, 99),
          position: text(p, 'position', 10),
          age,
          bio: text(p, 'bio', 500, false),
          photo: mediaUrl(text(p, 'photo', 3000000, false)),
        };
        if (p.id) {
          await db.update(s.players).set(values).where(eq(s.players.id, num(p, 'id')));
        } else {
          const [player] = await db.insert(s.players).values(values).returning();
          result.id = player.id;
        }
        break;
      }
      case 'players.bulk': {
        const teamId = num(p, 'teamId');
        ownedTeam(teamId);
        const rawText = text(p, 'rawText', 50000);
        const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (!lines.length) throw new Error('يرجى كتابة أو لصق أسماء اللاعبين');

        // دالة تطبيع النص العربي المتقدمة لمطابقة المكرر بذكاء
        const norm = (str: string) =>
          str
            .toLowerCase()
            .replace(/[\u064B-\u065F\u0670]/g, '') // حذف التشكيل
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/ؤ/g, 'و')
            .replace(/ئ/g, 'ي')
            .replace(/عبد\s+/g, 'عبد') // توحيد عبد الله وعبدالله
            .replace(/ابو\s+/g, 'ابو')
            .replace(/\s+/g, ' ')
            .trim();

        // جلب أسماء وأرقام لاعبي الفريق والمنصة
        const allPlayers = await db.select({ number: s.players.number, name: s.players.name, teamId: s.players.teamId }).from(s.players);
        const teamUsedNumbers = new Set(allPlayers.filter(pl => pl.teamId === teamId).map(pl => pl.number));
        const teamNames = new Set(allPlayers.filter(pl => pl.teamId === teamId).map(pl => norm(pl.name)));
        const allNames = new Set(allPlayers.map(pl => norm(pl.name)));

        let nextNum = 1;
        const getNextAvailableNumber = () => {
          while (teamUsedNumbers.has(nextNum) && nextNum < 99) nextNum++;
          teamUsedNumbers.add(nextNum);
          return nextNum <= 99 ? nextNum : 0;
        };

        const insertedList = [];
        const skippedNames: string[] = [];

        for (const line of lines) {
          // تحديد المركز
          let position = 'MID';
          if (/حارس|حراسة|مرمى|gk/i.test(line)) position = 'GK';
          else if (/مدافع|دفاع|ظهير|قلب دفاع|def|cb|lb|rb/i.test(line)) position = 'DEF';
          else if (/مهاجم|هجوم|جناح|رأس حربة|fwd|st|rw|lw/i.test(line)) position = 'FWD';
          else if (/وسط|ارتكاز|صانع|mid|cm|dm|am/i.test(line)) position = 'MID';

          // استخراج رقم القميص
          const numMatch = line.match(/(?:^|[^\d])(\d{1,2})(?:[^\d]|$)/);
          let shirtNumber = numMatch ? parseInt(numMatch[1], 10) : 0;
          if (!shirtNumber || teamUsedNumbers.has(shirtNumber)) {
            shirtNumber = getNextAvailableNumber();
          } else {
            teamUsedNumbers.add(shirtNumber);
          }

          // تنظيف الاسم من الألقاب والرموز
          let cleanName = line
            .replace(/\(.*?\)|\[.*?\]/g, '')
            .replace(/(?:الكابتن|كابتن|اللاعب|حارس|مدافع|وسط|مهاجم|دفاع|هجوم|ارتكاز|ظهير)/gi, '')
            .replace(/^[0-9#\-\.\s،,]+/, '')
            .replace(/[0-9#\-\.\s،,]+$/, '')
            .trim();

          if (!cleanName || cleanName.length < 2) continue;

          const normalizedName = norm(cleanName);
          // إذا كان الاسم مسجلاً بالفريق أو بالمنصة مسبقاً، يتم استبعاده وتسجيل اسمه
          if (teamNames.has(normalizedName) || allNames.has(normalizedName)) {
            skippedNames.push(cleanName);
            continue;
          }

          insertedList.push({
            name: cleanName.slice(0, 80),
            teamId,
            number: shirtNumber,
            position,
            age: 0,
            bio: '',
            photo: '',
          });
          teamNames.add(normalizedName);
          allNames.add(normalizedName);
        }

        if (!insertedList.length) {
          throw new Error(skippedNames.length > 0 ? `كل الأسماء بالقائمة مسجلة مسبقاً: (${skippedNames.slice(0, 4).join('، ')}${skippedNames.length > 4 ? '...' : ''})` : 'لم يتم العثور على أسماء صالحة في القائمة');
        }

        for (const item of insertedList) {
          await db.insert(s.players).values(item);
        }
        result.count = insertedList.length;
        result.duplicates = skippedNames.length;
        result.skippedNames = skippedNames;
        break;
      }
      case 'players.cleanupDuplicates': {
        requireSuper();
        const norm = (str: string) =>
          str
            .toLowerCase()
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/ؤ/g, 'و')
            .replace(/ئ/g, 'ي')
            .replace(/عبد\s+/g, 'عبد')
            .replace(/ابو\s+/g, 'ابو')
            .replace(/\s+/g, ' ')
            .trim();

        const all = await db.select().from(s.players).orderBy(s.players.id);
        const groups = new Map<string, typeof all>();

        for (const p of all) {
          // التجميع حسب الفريق والاسم المطبع
          const key = `${p.teamId}_${norm(p.name)}`;
          const list = groups.get(key) || [];
          list.push(p);
          groups.set(key, list);
        }

        let mergedCount = 0;
        for (const [_, list] of groups.entries()) {
          if (list.length <= 1) continue;
          // الاحتفاظ بأول لاعب (الأساسي)
          const primary = list[0];
          const dupes = list.slice(1);

          for (const dupe of dupes) {
            // نقل كل الأحداث والأهداف والإنذارات إلى اللاعب الأصلي
            await db.update(s.matchEvents).set({ playerId: primary.id }).where(eq(s.matchEvents.playerId, dupe.id));
            await db.update(s.matchEvents).set({ assistId: primary.id }).where(eq(s.matchEvents.assistId, dupe.id));
            await db.update(s.matches).set({ motmPlayerId: primary.id }).where(eq(s.matches.motmPlayerId, dupe.id));
            await db.update(s.careers).set({ playerId: primary.id }).where(eq(s.careers.playerId, dupe.id));
            // حذف النسخة المكررة بعد دمج كل بياناتها بأمان
            await db.delete(s.players).where(eq(s.players.id, dupe.id));
            mergedCount++;
          }
        }

        result.merged = mergedCount;
        break;
      }
      case 'player.delete': {
        const [target] = await db.select().from(s.players).where(eq(s.players.id, num(p, 'id')));
        if (target) {
          ownedTeam(target.teamId);
          await db.delete(s.players).where(eq(s.players.id, target.id));
        }
        break;
      }
      case 'career.save': {
        const playerId = num(p, 'playerId');
        const target = await findPlayer(playerId);
        ownedTeam(target.teamId);
        const values = {
          playerId,
          teamName: text(p, 'teamName', 80),
          fromYear: num(p, 'fromYear', 1980, 2100),
          toYear: p.toYear ? num(p, 'toYear', 1980, 2100) : null,
          role: text(p, 'role', 40, false),
        };
        if (p.id) {
          await db.update(s.careers).set(values).where(eq(s.careers.id, num(p, 'id')));
        } else {
          await db.insert(s.careers).values(values);
        }
        break;
      }
      case 'career.delete': {
        const [c] = await db.select().from(s.careers).where(eq(s.careers.id, num(p, 'id')));
        if (c) {
          const target = await findPlayer(c.playerId);
          ownedTeam(target.teamId);
          await db.delete(s.careers).where(eq(s.careers.id, c.id));
        }
        break;
      }
      case 'tournament.save': {
        allow('canManageTournaments');
        const values = {
          name: text(p, 'name', 120),
          season: text(p, 'season', 40),
          format: text(p, 'format', 30),
          year: num(p, 'year', 2000, 2100),
          currentRound: text(p, 'currentRound', 40, false),
          teamCount: num(p, 'teamCount', 2, 64),
          status: text(p, 'status', 20),
          description: text(p, 'description', 800, false),
        };
        if (p.id) {
          await db.update(s.tournaments).set(values).where(eq(s.tournaments.id, num(p, 'id')));
        } else {
          const [t] = await db.insert(s.tournaments).values(values).returning();
          result.id = t.id;
        }
        break;
      }
      case 'tournament.delete': {
        allow('canManageTournaments');
        await db.delete(s.tournaments).where(eq(s.tournaments.id, num(p, 'id')));
        break;
      }
      case 'match.save': {
        allow('canEditMatches');
        const homeId = num(p, 'homeId');
        const awayId = num(p, 'awayId');
        if (homeId === awayId) throw new Error('لا يمكن اختيار نفس الفريق للمباراة');
        await findTeam(homeId);
        await findTeam(awayId);
        const values = {
          tournamentId: p.tournamentId ? num(p, 'tournamentId') : null,
          homeId,
          awayId,
          date: text(p, 'date', 20, false),
          time: text(p, 'time', 20, false),
          stadium: text(p, 'stadium', 100),
          homeScore: num(p, 'homeScore', 0, 99),
          awayScore: num(p, 'awayScore', 0, 99),
          status: text(p, 'status', 20),
          round: text(p, 'round', 40, false),
          stage: text(p, 'stage', 30, false) || 'league',
          group: text(p, 'group', 30, false),
          refereeId: p.refereeId ? num(p, 'refereeId') : null,
          report: text(p, 'report', 3000, false),
          supervisor: text(p, 'supervisor', 80, false),
          sheetNumber: p.sheetNumber ? num(p, 'sheetNumber', 1, 99999) : null,
          penaltyHome: p.penaltyHome !== undefined && p.penaltyHome !== null ? num(p, 'penaltyHome', 0, 99) : null,
          penaltyAway: p.penaltyAway !== undefined && p.penaltyAway !== null ? num(p, 'penaltyAway', 0, 99) : null,
          motmPlayerId: p.motmPlayerId ? num(p, 'motmPlayerId') : null,
        };
        if (p.id) {
          await db.update(s.matches).set(values).where(eq(s.matches.id, num(p, 'id')));
          if (values.status === 'finished') await advanceMatch(num(p, 'id'));
        } else {
          const [m] = await db.insert(s.matches).values(values).returning();
          result.id = m.id;
        }
        break;
      }
      case 'match.score': {
        const id = num(p, 'id');
        if (!can('canEditMatches') && !can('canRefereeAnyMatch') && !(await canOfficiate(id))) {
          throw new Error('تحديث النتيجة متاح لمدير المنصة أو لحكم المباراة المعتمد');
        }
        const values = {
          homeScore: num(p, 'homeScore', 0, 99),
          awayScore: num(p, 'awayScore', 0, 99),
          status: text(p, 'status', 20),
          minute: num(p, 'minute', 0, 140),
          penaltyHome: p.penaltyHome !== undefined && p.penaltyHome !== null ? num(p, 'penaltyHome', 0, 99) : null,
          penaltyAway: p.penaltyAway !== undefined && p.penaltyAway !== null ? num(p, 'penaltyAway', 0, 99) : null,
          motmPlayerId: p.motmPlayerId ? num(p, 'motmPlayerId') : null,
        };
        await db.update(s.matches).set(values).where(eq(s.matches.id, id));
        if (values.status === 'finished') await advanceMatch(id);
        break;
      }
      case 'match.clock': {
        const id = num(p, 'id');
        if (!can('canEditMatches') && !can('canRefereeAnyMatch') && !(await canOfficiate(id))) {
          throw new Error('التحكم بساعة المباراة متاح لمدير المنصة أو لحكم المباراة المعتمد');
        }
        const step = text(p, 'step', 20);
        const [m] = await db.select().from(s.matches).where(eq(s.matches.id, id));
        if (!m) throw new Error('المباراة غير موجودة');
        const [settings] = await db.select().from(s.siteSettings).limit(1);
        const half = Number(settings?.moderation && (settings.moderation as Record<string, unknown>)['halfMinutes']) || 45;
        const now = new Date().toISOString();
        const title = await matchTitle(m);

        if (step === 'first') {
          await db.update(s.matches).set({ status: 'live', clockPeriod: 'first', clockStartedAt: now, minute: 0 }).where(eq(s.matches.id, id));
          await broadcastMatch(id, `صافرة بداية المباراة: ${title}`);
          await safePush('matches', { title: 'صافرة البداية ⚽', body: `انطلقت الآن: ${title}`, href: `/matches/${id}` }, `match:${id}:start`);
        } else if (step === 'half') {
          await db.update(s.matches).set({ clockPeriod: 'half', clockStartedAt: null, minute: half }).where(eq(s.matches.id, id));
          await broadcastMatch(id, `نهاية الشوط الأول: ${title}`);
          await safePush('matches', { title: 'استراحة الشوطين ⏱️', body: `نهاية الشوط الأول: ${title}`, href: `/matches/${id}` }, `match:${id}:half`);
        } else if (step === 'second') {
          await db.update(s.matches).set({ status: 'live', clockPeriod: 'second', clockStartedAt: now, minute: half }).where(eq(s.matches.id, id));
          await broadcastMatch(id, `انطلق الشوط الثاني: ${title}`);
        } else if (step === 'end') {
          await db.update(s.matches).set({ status: 'finished', clockPeriod: 'ended', clockStartedAt: null, minute: half * 2 }).where(eq(s.matches.id, id));
          await broadcastMatch(id, `نهاية المباراة: ${title}`);
          await safePush('matches', { title: 'صافرة النهاية 🏁', body: `انتهت المباراة: ${title}`, href: `/matches/${id}` }, `match:${id}:end`);
          await advanceMatch(id);
        } else if (step === 'reset') {
          await db.update(s.matches).set({ status: 'scheduled', clockPeriod: '', clockStartedAt: null, minute: 0 }).where(eq(s.matches.id, id));
        } else {
          throw new Error('خطوة غير صالحة');
        }
        break;
      }
      case 'event.add': {
        const matchIdForRef = num(p, 'matchId'); if (!can('canEditMatches') && !can('canRefereeAnyMatch') && !(await canOfficiate(matchIdForRef))) throw new Error('تعديل الأحداث متاح لمدير المنصة، أو من يملك صلاحية تعديل المباريات، أو حكم المباراة المعتمد');
        const m = await findMatch(matchIdForRef); const teamId = num(p, 'teamId'); if (![m.homeId, m.awayId].includes(teamId)) throw new Error('الفريق ليس طرفاً في المباراة');
        const type = text(p, 'type'); if (!['goal', 'yellow', 'red', 'own-goal', 'sub'].includes(type)) throw new Error('نوع الحدث غير صالح');
        const player = await findPlayer(num(p, 'playerId')); if (player.teamId !== teamId) throw new Error('اللاعب لا ينتمي إلى الفريق المحدد');
        const assistId = p.assistId ? num(p, 'assistId') : null; if (assistId && (await findPlayer(assistId)).teamId !== teamId) throw new Error('صانع الهدف لا ينتمي إلى الفريق');
        const addedEvent = await db.transaction(async tx => { const [row] = await tx.insert(s.matchEvents).values({ matchId: m.id, teamId, playerId: player.id, assistId: type === 'goal' ? assistId : null, type, minute: num(p, 'minute', 1, 120) }).returning(); if (type === 'goal' || type === 'own-goal') { const scoring = type === 'own-goal' ? (teamId === m.homeId ? 'awayScore' : 'homeScore') : teamId === m.homeId ? 'homeScore' : 'awayScore'; await tx.update(s.matches).set({ [scoring]: m[scoring] + 1, status: m.status === 'scheduled' ? 'live' : m.status }).where(eq(s.matches.id, m.id)); } return row; }); result.id = addedEvent.id;
        { const fresh = await findMatch(m.id); const label = ({ goal: '⚽ هدف', 'own-goal': '⚽ هدف عكسي', yellow: '🟨 بطاقة صفراء', red: '🟥 بطاقة حمراء', sub: '🔁 تبديل' } as Record<string, string>)[type]; await broadcastMatch(m.id, `${label} ${player.name} (${addedEvent.minute}′) — ${await matchTitle(fresh)}`); await safePush('matches', { title: 'منصة المنار الرياضية', body: `${label} ${player.name} (${addedEvent.minute}′)`, href: `/matches/${m.id}` }, `match:${m.id}:${addedEvent.id}`); }
        break;
      }
      case 'event.delete': {
        const [ev] = await db.select().from(s.matchEvents).where(eq(s.matchEvents.id, num(p, 'id'))); if (ev && !can('canEditMatches') && !can('canRefereeAnyMatch') && !(await canOfficiate(ev.matchId))) throw new Error('تعديل الأحداث متاح لمدير المنصة، أو من يملك صلاحية تعديل المباريات، أو حكم المباراة المعتمد'); if (!ev) break; const m = await findMatch(ev.matchId);
        await db.transaction(async tx => { await tx.delete(s.matchEvents).where(eq(s.matchEvents.id, ev.id)); if (['goal', 'own-goal'].includes(ev.type)) { const scoring = (ev.type === 'own-goal' ? ev.teamId !== m.homeId : ev.teamId === m.homeId) ? 'homeScore' : 'awayScore'; await tx.update(s.matches).set({ [scoring]: Math.max(0, m[scoring] - 1) }).where(eq(s.matches.id, m.id)); } }); break;
      }
      case 'match.delete': allow('canEditMatches'); await db.delete(s.matches).where(eq(s.matches.id, num(p, 'id'))); break;
      case 'lineup.save': {
        const matchId = num(p, 'matchId'), teamId = num(p, 'teamId'); if (!can('canEditAnyLineup')) ownedTeam(teamId); const m = await findMatch(matchId); if (![m.homeId, m.awayId].includes(teamId)) throw new Error('الفريق ليس طرفاً في هذه المباراة');
        if (!Array.isArray(p.positions) || p.positions.length > 11) throw new Error('التشكيلة غير صالحة');
        const positions = p.positions as { playerId: number; x: number; y: number }[];
        if (new Set(positions.map(pos => pos.playerId)).size !== positions.length || positions.some(pos => !Number.isInteger(pos.playerId) || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || pos.x < 5 || pos.x > 95 || pos.y < 5 || pos.y > 95)) throw new Error('مواضع اللاعبين غير صالحة');
        const teamPlayers = await db.select().from(s.players).where(eq(s.players.teamId, teamId)); if (positions.some(pos => !teamPlayers.some(player => player.id === pos.playerId))) throw new Error('يمكن اختيار لاعبي فريقك فقط');
        const published = p.published === true; if (published && positions.length !== 11) throw new Error('أكمل اللاعبين الأحد عشر قبل نشر التشكيلة');
        const values = { matchId, teamId, formation: text(p, 'formation', 15), published, positions };
        await db.insert(s.lineups).values(values).onConflictDoUpdate({ target: [s.lineups.matchId, s.lineups.teamId], set: { formation: values.formation, published, positions } }); break;
      }
      case 'news.save': {
        const teamId = p.teamId ? num(p, 'teamId') : null; if (!superAdmin && !can('canPublishNews') && (!teamId || me.teamId !== teamId)) throw new Error('يمكنك نشر أخبار فريقك فقط — أو اطلب صلاحية نشر الأخبار');
        const values = { title: text(p, 'title', 180), excerpt: text(p, 'excerpt', 400), body: text(p, 'body', 16000), image: mediaUrl(text(p, 'image', 3000000, false) || '/images/stadium.jpg'), category: text(p, 'category', 70), teamId };
        if (p.id) { const [article] = await db.select().from(s.news).where(eq(s.news.id, num(p, 'id'))); if (!article) throw new Error('الخبر غير موجود'); if (!superAdmin) ownedTeam(article.teamId!); await db.update(s.news).set(values).where(eq(s.news.id, article.id)); } else { const [article] = await db.insert(s.news).values(values).returning(); result.id = article.id; }
        await safePush('news', { title: 'خبر جديد في منصة المنار', body: values.title, href: `/news/${result.id || p.id}` }, `news:${result.id || p.id}`); break;
      }
      case 'news.delete': { const [article] = await db.select().from(s.news).where(eq(s.news.id, num(p, 'id'))); if (article) { if (!superAdmin && !can('canPublishNews')) ownedTeam(article.teamId!); await db.delete(s.news).where(eq(s.news.id, article.id)); } break; }
      case 'gallery.save': { const teamId = num(p, 'teamId'); if (!can('canUploadHighlights')) ownedTeam(teamId); const type = text(p, 'type'); if (!['image', 'video'].includes(type)) throw new Error('نوع غير صالح'); await db.insert(s.gallery).values({ teamId, type, url: mediaUrl(text(p, 'url', 6000000)), caption: text(p, 'caption', 160) }); break; }
      case 'gallery.delete': { const [item] = await db.select().from(s.gallery).where(eq(s.gallery.id, num(p, 'id'))); if (item && !can('canUploadHighlights')) ownedTeam(item.teamId); await db.delete(s.gallery).where(eq(s.gallery.id, num(p, 'id'))); break; }
      case 'comment.moderate': allow(['canApproveComments', 'canModeratePosts']); { const status = text(p, 'status'); if (!['approved', 'rejected'].includes(status)) throw new Error('حالة المراجعة غير صالحة'); await db.update(s.comments).set({ status }).where(eq(s.comments.id, num(p, 'id'))); } break;
      case 'comment.delete': allow(['canApproveComments', 'canBanUsers']); await db.delete(s.comments).where(eq(s.comments.id, num(p, 'id'))); break;
      case 'poll.save': { allow(['canPublishNews', 'canAccessAdmin']); const options = String(p.options || '').split('\n').map(v => v.trim()).filter(Boolean); if (options.length < 2 || options.length > 8) throw new Error('أضف من خيارين إلى ثمانية خيارات'); const values = { question: text(p, 'question', 250), description: text(p, 'description', 500, false), active: p.active !== false, options: options.map((label, i) => ({ id: i + 1, label, votes: 0 })) }; if (p.id) { const { options: _options, ...rest } = values; await db.update(s.polls).set(rest).where(eq(s.polls.id, num(p, 'id'))); } else await db.insert(s.polls).values(values); break; }
      case 'poll.delete': allow(['canPublishNews', 'canAccessAdmin']); await db.delete(s.polls).where(eq(s.polls.id, num(p, 'id'))); break;
      case 'invite.create': { requireSuper(); const teamId = num(p, 'teamId'); await findTeam(teamId); const token = randomBytes(24).toString('hex'); const [invite] = await db.insert(s.invites).values({ token, teamId, expiresAt: new Date(Date.now() + 7 * 86400000) }).returning(); result.token = token; break; }
      case 'invite.delete': requireSuper(); await db.delete(s.invites).where(eq(s.invites.id, num(p, 'id'))); break;
      case 'push.broadcast': {
        allow('canEditSite');
        const title = text(p, 'title', 120);
        const body = text(p, 'body', 400);
        const href = text(p, 'href', 200, false) || '/';
        const tag = `admin-broadcast-${Date.now()}`;
        await safePush('general', { title, body, href }, tag);
        break;
      }
      case 'view.match': {
        const id = num(p, 'id');
        await db.update(s.matches).set({ views: sql`${s.matches.views} + 1` }).where(eq(s.matches.id, id));
        break;
      }
      case 'view.news': {
        const id = num(p, 'id');
        await db.update(s.news).set({ views: sql`${s.news.views} + 1` }).where(eq(s.news.id, id));
        break;
      }
      case 'view.team': {
        const id = num(p, 'id');
        await db.update(s.teams).set({ views: sql`${s.teams.views} + 1` }).where(eq(s.teams.id, id));
        break;
      }
      default: throw new Error('العملية المطلوبة غير متوفرة');
    }
    return NextResponse.json({ ok: true, message: 'تم الحفظ بنجاح', ...result });
  } catch (error) {
    const e = error as Error; const duplicate = e.message.includes('unique') || e.message.includes('duplicate');
    const msg = duplicate ? 'هذا العنصر مسجل مسبقاً' : (e.message || 'حدث خطأ أثناء معالجة الطلب');
    return NextResponse.json({ ok: false, error: msg, message: msg }, { status: 400 });
  }
}
