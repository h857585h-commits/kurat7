import { safePush } from './push.server';
import { NextResponse, type NextRequest } from '@/lib/next-shims/server';
import { randomBytes } from 'node:crypto';
import { cookies } from '@/lib/next-shims/headers';
import { and, eq, inArray, ne, desc, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import * as s from '@/db/schema';
import { ensureSeeded } from '@/lib/seed';
import { createAuthAccount, deleteAuthAccount, getCurrentUser, type CurrentUser } from '@/lib/auth';
import { calculateTable, playerStats } from '@/lib/stats';
import { handleSocial } from '@/lib/social-api';
import type { Snapshot } from '@/lib/data';
import { scheduleDate, scheduleTime, roundDate } from '@/lib/match-schedule';
import { playerIsInSquad } from '@/lib/player-squads';
import { exportBackup, importBackup } from '@/lib/backup.server';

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
  let currentAction = '';
  try {
    await ensureSeeded();
    const parsed: unknown = await req.json().catch(() => null);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('صيغة الطلب غير صالحة');
    const body = parsed as Payload;
    const action = text(body, 'action');
    currentAction = action;
    const rawPayload = body.payload;
    const p = rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload) ? rawPayload as Payload : {};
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
      // matches.refereeId stores the referee profile ID (the match form uses
      // referees.id), not the linked users.id account ID.
      const [referee] = await db.select({ id: s.referees.id }).from(s.referees).where(eq(s.referees.userId, me.id)).limit(1);
      return Boolean(referee && match.refereeId === referee.id);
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

    const notifyTransferParties = async (request: { fromTeamId: number; toTeamId: number; initiatedBy: number }, message: string, notifyLeague = false) => {
      try {
        const recipientFilter = notifyLeague
          ? or(eq(s.users.teamId, request.fromTeamId), eq(s.users.teamId, request.toTeamId), eq(s.users.id, request.initiatedBy), eq(s.users.role, 'super'))
          : or(eq(s.users.teamId, request.fromTeamId), eq(s.users.teamId, request.toTeamId), eq(s.users.id, request.initiatedBy));
        const recipients = await db.select({ id: s.users.id }).from(s.users).where(recipientFilter);
        if (recipients.length) await db.insert(s.notifications).values([...new Set(recipients.map(user => user.id))].map(userId => ({ userId, actorId: me?.id ?? null, kind: 'transfer', text: message, href: '/transfers' })));
      } catch (error) {
        console.warn('[manar] transfer notification failed:', error instanceof Error ? error.message : String(error));
      }
    };

    const result: Record<string, unknown> = {};

    const socialRes = await handleSocial(action, p, me);
    if (socialRes) return socialRes;

    switch (action) {
      case 'backup.export': {
        requireSuper();
        result.data = await exportBackup();
        break;
      }
      case 'backup.import': {
        requireSuper();
        Object.assign(result, await importBackup(p.data));
        break;
      }
      case 'setup': {
        const [existing] = await db.select({ count: sql<number>`count(*)` }).from(s.users);
        if (Number(existing?.count || 0) > 0) throw new Error('الموقع مُطلق مسبقاً. سجل الدخول بالحساب المعتمد.');
        const email = text(p, 'email', 120).toLowerCase();
        const password = text(p, 'password', 100);
        const name = text(p, 'name', 80);
        const authUser = await createAuthAccount(email, password, name);
        await db.insert(s.users).values({
          authId: authUser,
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
        const authUser = await createAuthAccount(email, password, name);
        await db.insert(s.users).values({
          authId: authUser,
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
        const [existing] = await db.select().from(s.pollVotes).where(and(eq(s.pollVotes.pollId, pollId), eq(s.pollVotes.voterId, voterToken)));
        if (existing) throw new Error('لقد شاركت بصوتك في هذا الاستفتاء مسبقاً');
        await db.insert(s.pollVotes).values({ pollId, optionId, voterId: voterToken });
        const opts = (poll.options || []) as { id: number; label: string; votes: number }[];
        const nextOpts = opts.map(o => o.id === optionId ? { ...o, votes: (o.votes || 0) + 1 } : o);
        await db.update(s.polls).set({ options: nextOpts }).where(eq(s.polls.id, pollId));
        break;
      }
      case 'settings.save': {
        requireSuper();
        const [existing] = await db.select().from(s.siteSettings).limit(1);
        const currentLabels = (existing?.labels || {}) as Record<string, string>;
        const nextLabels: Record<string, string> = { ...currentLabels };

        // تخزين التسميات ومفاتيح إخفاء التبويبات وإعدادات نافذة الانتقالات.

        for (const [k, v] of Object.entries(p)) {
          if (k.startsWith('label_') || k.startsWith('hide_')) {
            nextLabels[k] = typeof v === 'boolean' ? (v ? '1' : '0') : String(v ?? '');
          }
        }
        if (typeof p.transfer_window_open === 'boolean') nextLabels.transfer_window_open = p.transfer_window_open ? '1' : '0';
        for (const key of ['transfer_window_start', 'transfer_window_end']) {
          if (typeof p[key] === 'string') {
            const value = (p[key] as string).trim();
            if (value && !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) throw new Error('تاريخ نافذة الانتقالات غير صالح');
            nextLabels[key] = value;
          }
        }
        const windowStart = nextLabels.transfer_window_start || '';
        const windowEnd = nextLabels.transfer_window_end || '';
        if (windowStart && windowEnd && windowStart > windowEnd) throw new Error('تاريخ بداية النافذة يجب أن يسبق تاريخ نهايتها');

        const moderation = {
          ...(existing?.moderation || {}),
          ...(typeof p.moderatePosts === 'boolean' ? { posts: p.moderatePosts } : {}),
          ...(typeof p.moderateStories === 'boolean' ? { stories: p.moderateStories } : {}),
          ...(typeof p.moderateComments === 'boolean' ? { comments: p.moderateComments } : {}),
          ...(typeof p.allowPosts === 'boolean' ? { allowPosts: p.allowPosts } : {}),
          ...(typeof p.allowComments === 'boolean' ? { allowComments: p.allowComments } : {}),
          ...(typeof p.allowSignup === 'boolean' ? { allowSignup: p.allowSignup } : {}),
          ...(p.halfMinutes ? { halfMinutes: Number(p.halfMinutes) } : {}),
        };

        const privacy = {
          ...(existing?.privacy || {}),
          ...(p.followerLists ? { followerLists: p.followerLists as 'public' | 'logged' | 'self' } : {}),
        };

        if (existing) {
          await db.update(s.siteSettings).set({ labels: nextLabels, moderation, privacy }).where(eq(s.siteSettings.id, existing.id));
        } else {
          await db.insert(s.siteSettings).values({ labels: nextLabels, moderation, privacy });
        }
        break;
      }
      case 'branding.save': {
        requireSuper();
        const [existing] = await db.select().from(s.siteSettings).limit(1);
        const currentBranding = (existing?.branding || {}) as Record<string, string>;
        const nextBranding: Record<string, string> = { ...currentBranding };
        const imageFields = new Set(['logo', 'favicon', 'thumbnail', 'ogImage']);
        for (const [k, val] of Object.entries(p)) {
          if (k.startsWith('brand_') && typeof val === 'string') {
            const cleanKey = k.replace(/^brand_/, '');
            const maxLength = imageFields.has(cleanKey) ? 600_000 : 4_000;
            if (val.length > maxLength) throw new Error(`الصورة ${cleanKey} أكبر من الحد المسموح بعد الضغط`);
            nextBranding[cleanKey] = imageFields.has(cleanKey) ? mediaUrl(val) : val;
          }
        }
        if (existing) {
          await db.update(s.siteSettings).set({ branding: nextBranding }).where(eq(s.siteSettings.id, existing.id));
        } else {
          await db.insert(s.siteSettings).values({ branding: nextBranding });
        }
        break;
      }
      case 'data.wipe': {
        requireSuper();
        const target = text(p, 'target', 50);
        if (target === 'matches') {
          await db.delete(s.matchEvents);
          await db.delete(s.lineups);
          await db.delete(s.matches);
        } else if (target === 'tournaments') {
          await db.delete(s.matchEvents);
          await db.delete(s.lineups);
          await db.delete(s.matches);
          await db.delete(s.tournaments);
        } else if (target === 'news') {
          await db.delete(s.news);
        } else if (target === 'all_sports') {
          await db.delete(s.matchEvents);
          await db.delete(s.lineups);
          await db.delete(s.matches);
          await db.delete(s.tournaments);
          await db.delete(s.players);
          await db.delete(s.teams);
          await db.delete(s.news);
        } else {
          throw new Error('نوع المسح غير صالح');
        }
        break;
      }
      /* ── إدارة الحكام وإنشاء حسابات الدخول الرسمية ── */
      case 'referee.save': {
        requireSuper();
        const name = text(p, 'name', 80);
        const phone = text(p, 'phone', 30, false);
        const photo = mediaUrl(text(p, 'photo', 3000000, false));
        const badgeNumber = text(p, 'badgeNumber', 40, false);
        const officialStatus = text(p, 'officialStatus', 30, false) || 'official';
        const leagueName = text(p, 'leagueName', 80, false) || 'دوري كرة المنار';
        const age = p.age ? num(p, 'age', 15, 75) : null;

        let userId: number | null = p.userId ? Number(p.userId) : null;

        if (p.email && p.password) {
          const email = text(p, 'email', 120).toLowerCase();
          const password = text(p, 'password', 100);
          if (password.length < 6) throw new Error('كلمة المرور يجب أن لا تقل عن 6 خانات');

          const authUser = await createAuthAccount(email, password, name);
          const [newUser] = await db.insert(s.users).values({
            authId: authUser,
            email,
            name,
            username: email.split('@')[0].slice(0, 30),
            role: 'referee',
            badge: 'referee',
            verified: true,
            verifiedNote: 'حكم معتمد بالرابطة',
            verifiedAt: new Date(),
          }).returning({ id: s.users.id });

          if (newUser) userId = newUser.id;
        }

        const values = {
          name,
          phone,
          photo,
          badgeNumber,
          officialStatus,
          leagueName,
          age,
          ...(userId ? { userId } : {}),
        };

        if (p.id) {
          await db.update(s.referees).set(values).where(eq(s.referees.id, num(p, 'id')));
        } else {
          const [created] = await db.insert(s.referees).values(values as typeof s.referees.$inferInsert).returning();
          result.id = created?.id;
        }
        break;
      }

      case 'referee.delete': {
        requireSuper();
        const id = num(p, 'id');
        await db.delete(s.referees).where(eq(s.referees.id, id));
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
          achievements: text(p, 'achievements', 2000, false).split(/\r?\n/).map(item => item.trim()).filter(Boolean),
          administrators: text(p, 'administrators', 3000, false).split(/\r?\n/).map(item => item.trim()).filter(Boolean),
          assistantCoaches: text(p, 'assistantCoaches', 2000, false).split(/\r?\n/).map(item => item.trim()).filter(Boolean),
          logo: mediaUrl(text(p, 'logo', 3000000, false)),
          approved: isNew ? (p.approved !== false) : undefined,
        };
        if (p.id) {
          await db.update(s.teams).set(values).where(eq(s.teams.id, num(p, 'id')));
        } else {
          const [team] = await db.insert(s.teams).values(values as typeof s.teams.$inferInsert).returning();
          result.id = team.id;
        }
        break;
      }
      case 'team.delete': {
        requireSuper();
        const id = num(p, 'id');
        await db.delete(s.teams).where(eq(s.teams.id, id));
        break;
      }
      case 'transfer.request': {
        if (!me) throw new Error('سجّل الدخول لتقديم طلب انتقال');
        if (me.role !== 'team' && !superAdmin) throw new Error('طلبات الانتقال متاحة لإداريي الفرق فقط');
        const subjectType = text(p, 'subjectType', 10);
        if (subjectType !== 'player' && subjectType !== 'coach') throw new Error('نوع انتقال غير صالح');
        const fromTeamId = num(p, 'fromTeamId', 1);
        const toTeamId = num(p, 'toTeamId', 1);
        if (fromTeamId === toTeamId) throw new Error('اختر فريقاً مستقبلاً مختلفاً');
        if (!superAdmin && me.teamId !== fromTeamId && me.teamId !== toTeamId) throw new Error('يمكنك تقديم طلب انتقال يخص فريقك فقط');
        const fromTeam = await findTeam(fromTeamId);
        const toTeam = await findTeam(toTeamId);
        const [siteSettings] = await db.select({ labels: s.siteSettings.labels }).from(s.siteSettings).limit(1);
        const transferLabels = (siteSettings?.labels || {}) as Record<string, string>;
        const localToday = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
        if (transferLabels.transfer_window_open === '0') throw new Error('نافذة الانتقالات مغلقة حالياً');
        if (transferLabels.transfer_window_start && localToday < transferLabels.transfer_window_start) throw new Error(`تبدأ نافذة الانتقالات بتاريخ ${transferLabels.transfer_window_start}`);
        if (transferLabels.transfer_window_end && localToday > transferLabels.transfer_window_end) throw new Error(`انتهت نافذة الانتقالات بتاريخ ${transferLabels.transfer_window_end}`);
        let subjectId: number | null = null;
        let subjectName = '';
        if (subjectType === 'player') {
          subjectId = num(p, 'subjectId', 1);
          const player = await findPlayer(subjectId);
          if (player.teamId !== fromTeamId) throw new Error('اللاعب غير مسجل حالياً مع الفريق المرسل');
          subjectName = player.name;
        } else {
          subjectName = text(p, 'subjectName', 80);
          if (fromTeam.manager.trim() !== subjectName) throw new Error('اسم المدرب لا يطابق مسؤول الفريق المرسل');
          if (toTeam.manager.trim() && toTeam.manager.trim() !== subjectName) throw new Error('الفريق المستقبل لديه مدرب مسجل؛ يجب معالجة ذلك أولاً');
        }
        const activeRequests = await db.select().from(s.transferRequests).where(inArray(s.transferRequests.status, ['pending', 'awaiting_league']));
        const duplicate = activeRequests.some(item => item.subjectType === subjectType && (subjectType === 'player' ? item.subjectId === subjectId : item.subjectName.toLocaleLowerCase('ar') === subjectName.toLocaleLowerCase('ar')));
        if (duplicate) throw new Error('يوجد طلب انتقال مفتوح لهذا اللاعب أو المدرب بالفعل');
        const today = new Date().toISOString().slice(0, 10);
        const effectiveDateInput = text(p, 'effectiveDate', 10, false);
        const effectiveDate = effectiveDateInput || today;
        const parsedEffectiveDate = new Date(`${effectiveDate}T00:00:00Z`);
        if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(effectiveDate) || Number.isNaN(parsedEffectiveDate.getTime()) || parsedEffectiveDate.toISOString().slice(0, 10) !== effectiveDate) throw new Error('تاريخ نفاذ الانتقال غير صالح');
        const requestNote = text(p, 'requestNote', 500, false);
        const [created] = await db.insert(s.transferRequests).values({
          subjectType, subjectId, subjectName, fromTeamId, toTeamId, initiatedBy: me.id,
          effectiveDate: effectiveDate || today, requestNote, status: 'pending',
        }).returning();
        result.id = created.id;
        await notifyTransferParties({ fromTeamId, toTeamId, initiatedBy: me.id }, `طلب انتقال ${subjectName} أُرسل للمراجعة.`, true);
        break;
      }
      case 'transfer.teamApprove': {
        if (!me || me.role !== 'team' || !me.teamId) throw new Error('موافقة الانتقال متاحة لإداريي الفرق فقط');
        const id = num(p, 'id', 1);
        const [request] = await db.select().from(s.transferRequests).where(eq(s.transferRequests.id, id));
        if (!request || request.status !== 'pending') throw new Error('طلب الانتقال غير متاح للموافقة');
        const isSource = me.teamId === request.fromTeamId;
        const isTarget = me.teamId === request.toTeamId;
        if (!isSource && !isTarget) throw new Error('هذا الطلب لا يخص فريقك');
        if (isSource && request.fromApprovedBy) throw new Error('وافق الفريق المرسل مسبقاً');
        if (isTarget && request.toApprovedBy) throw new Error('وافق الفريق المستقبل مسبقاً');
        const values = isSource ? { fromApprovedBy: me.id } : { toApprovedBy: me.id };
        const sourceApproved = isSource || Boolean(request.fromApprovedBy);
        const targetApproved = isTarget || Boolean(request.toApprovedBy);
        const nextStatus = sourceApproved && targetApproved ? 'awaiting_league' : 'pending';
        await db.update(s.transferRequests).set({ ...values, status: nextStatus, updatedAt: new Date() }).where(eq(s.transferRequests.id, id));
        await notifyTransferParties(request, nextStatus === 'awaiting_league' ? 'اكتملت موافقات الفريقين؛ الطلب بانتظار اعتماد إدارة البطولة.' : 'وصلت موافقة أحد الفريقين على طلب الانتقال.', nextStatus === 'awaiting_league');
        break;
      }
      case 'transfer.reject': {
        if (!me) throw new Error('سجّل الدخول لمتابعة الطلب');
        const id = num(p, 'id', 1);
        const [request] = await db.select().from(s.transferRequests).where(eq(s.transferRequests.id, id));
        if (!request || !['pending', 'awaiting_league'].includes(request.status)) throw new Error('طلب الانتقال غير متاح للرفض');
        if (!superAdmin && (me.role !== 'team' || (me.teamId !== request.fromTeamId && me.teamId !== request.toTeamId))) throw new Error('لا تملك صلاحية رفض هذا الطلب');
        const reason = text(p, 'reason', 300, false) || 'رُفض الطلب من أحد الأطراف';
        await db.update(s.transferRequests).set({ status: 'rejected', decisionNote: reason, updatedAt: new Date() }).where(eq(s.transferRequests.id, id));
        await notifyTransferParties(request, `رُفض طلب انتقال ${request.subjectName}. السبب: ${reason}`);
        break;
      }
      case 'transfer.finalize': {
        requireSuper();
        const id = num(p, 'id', 1);
        const [request] = await db.select().from(s.transferRequests).where(eq(s.transferRequests.id, id));
        if (!request || request.status !== 'awaiting_league') throw new Error('طلب الانتقال غير جاهز للاعتماد');
        await db.execute(sql`select public.finalize_transfer(${id}, ${me!.id})`);
        await notifyTransferParties(request, `اكتمل انتقال ${request.subjectName} إلى الفريق الجديد.`);
        break;
      }
      case 'player.squad.add': {
        if (!me || (me.role !== 'team' && !superAdmin)) throw new Error('ربط اللاعب بفرق إضافية متاح لإداري الفريق أو مدير المنصة');
        const playerId = num(p, 'playerId', 1);
        const teamId = num(p, 'teamId', 1);
        const player = await findPlayer(playerId);
        const team = await findTeam(teamId);
        if (!superAdmin && me.teamId !== teamId) throw new Error('يمكنك إضافة ارتباط للاعب إلى فريقك فقط');
        if (!team.approved && !superAdmin) throw new Error('لا يمكن ربط لاعبين بفريق غير معتمد');
        const affiliationType = text(p, 'affiliationType', 20);
        const squadCategory = text(p, 'squadCategory', 20);
        if (!['club', 'academy', 'selection'].includes(affiliationType)) throw new Error('نوع الجهة غير صالح');
        if (!['first', 'youth', 'junior'].includes(squadCategory)) throw new Error('الفئة العمرية غير صالحة');
        const season = text(p, 'season', 12);
        if (!/^\\d{4}(?:-\\d{2,4})?$/.test(season)) throw new Error('صيغة الموسم غير صالحة');
        if (player.teamId === teamId && squadCategory === 'first') throw new Error('هذا فريق اللاعب الأساسي ومسجل لديه بالفعل');
        const [existingLink] = await db.select().from(s.playerSquads).where(and(eq(s.playerSquads.playerId, playerId), eq(s.playerSquads.teamId, teamId), eq(s.playerSquads.squadCategory, squadCategory), eq(s.playerSquads.season, season)));
        if (existingLink) {
          await db.update(s.playerSquads).set({ affiliationType, active: true }).where(eq(s.playerSquads.id, existingLink.id));
          result.id = existingLink.id;
        } else {
          const [createdLink] = await db.insert(s.playerSquads).values({ playerId, teamId, affiliationType, squadCategory, season, active: true, createdBy: me.id }).returning();
          result.id = createdLink.id;
        }
        break;
      }
      case 'player.squad.remove': {
        if (!me || (me.role !== 'team' && !superAdmin)) throw new Error('إدارة ارتباطات اللاعب متاحة لإداري الفريق أو مدير المنصة');
        const id = num(p, 'id', 1);
        const [link] = await db.select().from(s.playerSquads).where(eq(s.playerSquads.id, id));
        if (!link) throw new Error('الارتباط غير موجود');
        if (!superAdmin && me.teamId !== link.teamId) throw new Error('يمكنك إدارة ارتباط لاعبي فريقك فقط');
        await db.update(s.playerSquads).set({ active: false }).where(eq(s.playerSquads.id, id));
        break;
      }
      case 'player.save': {
        const teamId = num(p, 'teamId');
        ownedTeam(teamId);
        const name = text(p, 'name', 80);
        const age = p.age ? num(p, 'age', 10, 70) : 0;
        const number = p.number ? num(p, 'number', 0, 99) : 0;
        const position = text(p, 'position', 20);
        const bio = text(p, 'bio', 1000, false);
        const photo = mediaUrl(text(p, 'photo', 3000000, false));
        const achievements = text(p, 'achievements', 3000, false).split(/\r?\n/).map(item => item.trim()).filter(Boolean);
        const values = { teamId, name, age, number, position, bio, photo, achievements };
        if (p.id) {
          await db.update(s.players).set(values).where(eq(s.players.id, num(p, 'id')));
        } else {
          const [player] = await db.insert(s.players).values(values).returning();
          result.id = player.id;
        }
        break;
      }
      case 'player.delete': {
        const id = num(p, 'id');
        const pRow = await findPlayer(id);
        if (pRow.teamId) ownedTeam(pRow.teamId);
        await db.delete(s.players).where(eq(s.players.id, id));
        break;
      }
      case 'players.bulk': {
        const teamId = num(p, 'teamId');
        ownedTeam(teamId);
        const raw = text(p, 'rawText', 50000);
        const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const existingTeamPlayers = await db.select({ id: s.players.id, name: s.players.name, achievements: s.players.achievements }).from(s.players).where(eq(s.players.teamId, teamId));
        const norm = (str: string) => str.replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
        const existingByName = new Map(existingTeamPlayers.map(player => [norm(player.name), player] as const));
        const toInsert: { teamId: number; name: string; number: number; position: string; age: number; achievements: string[] }[] = [];
        const achievementUpdates: { id: number; achievements: string[] }[] = [];
        const skippedNames: string[] = [];

        for (const line of lines) {
          const clean = line.replace(/^[-*•\d+.\s)]+/, '').trim();
          if (!clean) continue;
          let name = clean;
          let number = 0;
          let position = 'MID';
          let achievements: string[] = [];

          if (clean.includes('|')) {
            const columns = clean.split('|').map(value => value.trim());
            name = columns[0] || '';
            if (/^\d{1,2}$/.test(columns[1] || '')) number = Number(columns[1]);
            const positionText = columns[2] || '';
            if (/حارس|GK/i.test(positionText)) position = 'GK';
            else if (/مدافع|DF/i.test(positionText)) position = 'DEF';
            else if (/مهاجم|FW/i.test(positionText)) position = 'FWD';
            achievements = (columns[3] || '').split(/[؛;]/).map(item => item.trim()).filter(Boolean);
          } else {
            const numMatch = clean.match(/^(\d{1,2})\s*[-–:]\s*(.+)$/);
            if (numMatch && numMatch[1] && numMatch[2]) {
              number = Number(numMatch[1]);
              name = numMatch[2].trim();
            }
            if (name.includes('حارس') || name.includes('GK')) position = 'GK';
            else if (name.includes('مدافع') || name.includes('DF')) position = 'DEF';
            else if (name.includes('مهاجم') || name.includes('FW')) position = 'FWD';
            name = name.replace(/\([^)]*\)/g, '').trim();
          }
          if (!name) continue;

          const existing = existingByName.get(norm(name));
          if (existing) {
            skippedNames.push(name);
            if (achievements.length) {
              const mergedAchievements = [...new Set([...(existing.achievements || []), ...achievements])];
              if (existing.id > 0) achievementUpdates.push({ id: existing.id, achievements: mergedAchievements });
              else toInsert[-existing.id - 1].achievements = mergedAchievements;
              existing.achievements = mergedAchievements;
            }
            continue;
          }
          const created = { teamId, name, number, position, age: 0, achievements };
          existingByName.set(norm(name), { id: -toInsert.length - 1, name, achievements });
          toInsert.push(created);
        }

        if (toInsert.length > 0) await db.insert(s.players).values(toInsert);
        for (const update of achievementUpdates) await db.update(s.players).set({ achievements: update.achievements }).where(eq(s.players.id, update.id));
        result.count = toInsert.length;
        result.skippedNames = skippedNames;
        result.updatedAchievements = achievementUpdates.length;
        break;
      }
      case 'tournament.save': {
        requireSuper();
        const values = {
          name: text(p, 'name', 80),
          format: text(p, 'format', 20),
          season: text(p, 'season', 20),
          startDate: text(p, 'startDate', 30, false),
          description: text(p, 'description', 1000, false),
          rules: text(p, 'rules', 2000, false),
        };
        if (p.id) {
          await db.update(s.tournaments).set(values).where(eq(s.tournaments.id, num(p, 'id')));
        } else {
          const [t] = await db.insert(s.tournaments).values(values).returning();
          result.id = t.id;
        }
        break;
      }
      case 'tournament.generate': {
        requireSuper();
        const tournamentId = num(p, 'id');
        const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, tournamentId));
        if (!t) throw new Error('البطولة غير موجودة');
        const allTeams = await db.select().from(s.teams).where(eq(s.teams.approved, true));
        if (allTeams.length < 2) throw new Error('يجب توفر فريقين معتمدين على الأقل لتوليد المباريات');
        const fixtures: { tournamentId: number; homeId: number; awayId: number; round: string; status: string; date: string; time: string; stadium: string }[] = [];
        for (let i = 0; i < allTeams.length; i++) {
          for (let j = i + 1; j < allTeams.length; j++) {
            const h = allTeams[i]!;
            const a = allTeams[j]!;
            fixtures.push({
              tournamentId: t.id,
              homeId: h.id,
              awayId: a.id,
              round: 'الجولة الأولى',
              status: 'scheduled',
              date: '',
              time: '',
              stadium: 'ملعب المنار',
            });
          }
        }
        if (fixtures.length > 0) {
          await db.insert(s.matches).values(fixtures);
        }
        result.count = fixtures.length;
        break;
      }
      case 'match.save': {
        allow('canEditMatches');
        const values = {
          homeId: num(p, 'homeId'),
          awayId: num(p, 'awayId'),
          tournamentId: p.tournamentId ? num(p, 'tournamentId') : null,
          refereeId: p.refereeId ? num(p, 'refereeId') : null,
          date: text(p, 'date', 30, false),
          time: text(p, 'time', 30, false),
          stadium: text(p, 'stadium', 100),
          round: text(p, 'round', 50, false),
          report: text(p, 'report', 4000, false),
        };
        if (values.homeId === values.awayId) throw new Error('لا يمكن اختيار نفس الفريق للمواجهة');
        if (p.id) {
          await db.update(s.matches).set(values).where(eq(s.matches.id, num(p, 'id')));
        } else {
          const [m] = await db.insert(s.matches).values(values).returning();
          result.id = m.id;
        }
        break;
      }
      case 'match.score': {
        const matchId = num(p, 'id');
        if (!can('canEditMatches') && !(await canOfficiate(matchId))) {
          throw new Error('تحديث النتيجة متاح لمدير المنصة أو لحكم المباراة المعتمد');
        }
        const values = {
          homeScore: num(p, 'homeScore', 0, 99),
          awayScore: num(p, 'awayScore', 0, 99),
          status: text(p, 'status', 20),
          minute: num(p, 'minute', 0, 150),
          motmPlayerId: p.motmPlayerId ? num(p, 'motmPlayerId') : null,
          penaltyHome: p.penaltyHome ? num(p, 'penaltyHome', 0, 50) : null,
          penaltyAway: p.penaltyAway ? num(p, 'penaltyAway', 0, 50) : null,
          report: text(p, 'report', 4000, false),
        };
        await db.update(s.matches).set(values).where(eq(s.matches.id, matchId));
        await advanceMatch(matchId);
        break;
      }
      case 'match.clock': {
        const matchId = num(p, 'id');
        if (!can('canEditMatches') && !(await canOfficiate(matchId))) {
          throw new Error('إدارة ساعة المباراة متاحة لمدير المنصة أو لحكم المباراة المعتمد');
        }
        const match = await findMatch(matchId);
        const step = text(p, 'step', 20);
        if (step === 'reset') {
          if (match.status !== 'live') throw new Error('لا يمكن إلغاء مباراة لم تبدأ');
          await db.update(s.matches).set({ status: 'scheduled', minute: 0, clockPeriod: '', clockStartedAt: null }).where(eq(s.matches.id, matchId));
          break;
        }
        const [settings] = await db.select({ moderation: s.siteSettings.moderation }).from(s.siteSettings).limit(1);
        const configuredHalf = Number(settings?.moderation?.halfMinutes || 45);
        const halfMinutes = Number.isFinite(configuredHalf) ? Math.max(5, Math.min(60, configuredHalf)) : 45;
        const now = new Date().toISOString();
        if (step === 'first') {
          if (match.status === 'finished' || match.clockPeriod) throw new Error('لا يمكن بدء الشوط الأول من حالة المباراة الحالية');
          await db.update(s.matches).set({ status: 'live', minute: 0, clockPeriod: 'first', clockStartedAt: now }).where(eq(s.matches.id, matchId));
        } else if (step === 'half') {
          if (match.status !== 'live' || match.clockPeriod !== 'first') throw new Error('الشوط الأول غير مفعّل حالياً');
          await db.update(s.matches).set({ minute: halfMinutes, clockPeriod: 'half', clockStartedAt: null }).where(eq(s.matches.id, matchId));
        } else if (step === 'second') {
          if (match.status !== 'live' || match.clockPeriod !== 'half') throw new Error('يجب إنهاء الشوط الأول قبل بدء الشوط الثاني');
          await db.update(s.matches).set({ minute: halfMinutes, clockPeriod: 'second', clockStartedAt: now }).where(eq(s.matches.id, matchId));
        } else if (step === 'end') {
          if (match.status !== 'live' || match.clockPeriod !== 'second') throw new Error('يجب بدء الشوط الثاني قبل إنهاء المباراة');
          await db.update(s.matches).set({ status: 'finished', minute: halfMinutes * 2, clockPeriod: 'end', clockStartedAt: null }).where(eq(s.matches.id, matchId));
          await advanceMatch(matchId);
        } else {
          throw new Error('خطوة ساعة المباراة غير صالحة');
        }
        break;
      }
      case 'event.add': {
        const matchId = num(p, 'matchId');
        if (!can('canEditMatches') && !(await canOfficiate(matchId))) {
          throw new Error('تسجيل الأحداث متاح لمدير المنصة أو لحكم المباراة المعتمد');
        }
        const m = await findMatch(matchId);
        const teamId = num(p, 'teamId');
        const playerId = p.playerId ? num(p, 'playerId') : null;
        const assistId = p.assistId ? num(p, 'assistId') : null;
        const type = text(p, 'type', 20);
        const minute = num(p, 'minute', 0, 150);
        const player = playerId ? await findPlayer(playerId) : null;
        if (![m.homeId, m.awayId].includes(teamId)) throw new Error('الفريق ليس طرفاً في هذه المباراة');
        const playerBelongsToTeam = async (candidate: NonNullable<typeof player>) => {
          // The primary team is stored directly on players; don't require the
          // optional multi-squad migration just to record ordinary match events.
          if (candidate.teamId === teamId) return true;
          const squadLinks = await db.select().from(s.playerSquads).catch(() => []);
          return playerIsInSquad({ players: [candidate], playerSquads: squadLinks }, candidate.id, teamId);
        };
        if (player && !(await playerBelongsToTeam(player))) throw new Error('اللاعب غير مرتبط بالفريق الذي يسجل له الحدث');
        if (assistId) {
          const assister = await findPlayer(assistId);
          if (!(await playerBelongsToTeam(assister))) throw new Error('صانع الهدف غير مرتبط بالفريق المسجل للحدث');
        }

        const addedEvent = await db.transaction(async tx => {
          const [event] = await tx.insert(s.matchEvents).values({
            matchId,
            teamId,
            playerId,
            assistId,
            type,
            minute,
          }).returning({ id: s.matchEvents.id, matchId: s.matchEvents.matchId, teamId: s.matchEvents.teamId, playerId: s.matchEvents.playerId, assistId: s.matchEvents.assistId, type: s.matchEvents.type, minute: s.matchEvents.minute });

          if (type === 'goal' || type === 'own-goal') {
            const isHomeScoring = type === 'goal' ? teamId === m.homeId : teamId !== m.homeId;
            const scoreKey = isHomeScoring ? 'homeScore' : 'awayScore';
            await tx.update(s.matches).set({ [scoreKey]: m[scoreKey] + 1 }).where(eq(s.matches.id, m.id));
          }
          return event;
        });

        if (player) {
          const fresh = await findMatch(m.id);
          const label = ({ goal: '⚽ هدف', 'own-goal': '⚽ هدف عكسي', yellow: '🟨 بطاقة صفراء', red: '🟥 بطاقة حمراء', sub: '🔁 تبديل' } as Record<string, string>)[type] || 'حدث';
          // Notifications are best-effort; their failure must not report a saved
          // match event as failed and invite duplicate goal submissions.
          try {
            await broadcastMatch(m.id, `${label} ${player.name} (${addedEvent.minute}′) — ${await matchTitle(fresh)}`);
          } catch (error) {
            console.warn('[manar] event saved but in-app notification failed:', error instanceof Error ? error.message : String(error));
          }
          await safePush('matches', { title: 'منصة المنار الرياضية', body: `${label} ${player.name} (${addedEvent.minute}′)`, href: `/matches/${m.id}` }, `match:${m.id}:${addedEvent.id}`);
        }
        break;
      }
      case 'event.delete': {
        const [ev] = await db.select().from(s.matchEvents).where(eq(s.matchEvents.id, num(p, 'id')));
        if (ev && !can('canEditMatches') && !(await canOfficiate(ev.matchId))) {
          throw new Error('تعديل الأحداث متاح لمدير المنصة أو حكم المباراة المعتمد');
        }
        if (!ev) break;
        const m = await findMatch(ev.matchId);
        await db.transaction(async tx => {
          await tx.delete(s.matchEvents).where(eq(s.matchEvents.id, ev.id));
          if (['goal', 'own-goal'].includes(ev.type)) {
            const scoring = (ev.type === 'own-goal' ? ev.teamId !== m.homeId : ev.teamId === m.homeId) ? 'homeScore' : 'awayScore';
            await tx.update(s.matches).set({ [scoring]: Math.max(0, m[scoring] - 1) }).where(eq(s.matches.id, m.id));
          }
        });
        break;
      }
      case 'match.delete':
        allow('canEditMatches');
        await db.delete(s.matches).where(eq(s.matches.id, num(p, 'id')));
        break;
      case 'lineup.save': {
        const matchId = num(p, 'matchId'), teamId = num(p, 'teamId');
        if (!can('canEditAnyLineup')) ownedTeam(teamId);
        const m = await findMatch(matchId);
        if (![m.homeId, m.awayId].includes(teamId)) throw new Error('الفريق ليس طرفاً في هذه المباراة');
        if (!Array.isArray(p.positions) || p.positions.length > 11) throw new Error('التشكيلة غير صالحة');
        const positions = p.positions as { playerId: number; x: number; y: number }[];
        const selectedPlayerIds = positions.map(position => position.playerId);
        if (selectedPlayerIds.some(id => !Number.isInteger(id) || id < 1) || new Set(selectedPlayerIds).size !== selectedPlayerIds.length) throw new Error('قائمة لاعبي التشكيلة غير صالحة أو تحتوي تكراراً');
        const selectedPlayers = await db.select().from(s.players).where(inArray(s.players.id, selectedPlayerIds));
        const playerSquads = await db.select().from(s.playerSquads);
        if (selectedPlayers.length !== selectedPlayerIds.length || selectedPlayers.some(player => !playerIsInSquad({ players: [player], playerSquads }, player.id, teamId))) throw new Error('تتضمن التشكيلة لاعباً غير مرتبط بالفريق');
        const values = { matchId, teamId, formation: text(p, 'formation', 15), published: p.published === true, positions };
        await db.insert(s.lineups).values(values).onConflictDoUpdate({ target: [s.lineups.matchId, s.lineups.teamId], set: { formation: values.formation, published: values.published, positions } });
        break;
      }
      case 'news.save': {
        const teamId = p.teamId ? num(p, 'teamId') : null;
        if (!superAdmin && !can('canPublishNews') && (!teamId || me?.teamId !== teamId)) {
          throw new Error('يمكنك نشر أخبار فريقك فقط — أو اطلب صلاحية نشر الأخبار');
        }
        const title = text(p, 'title', 180);
        const excerpt = text(p, 'excerpt', 400, false) || title;
        const body = text(p, 'body', 16000, false) || title;
        const category = text(p, 'category', 70, false) || 'أخبار الفرق';
        const image = mediaUrl(text(p, 'image', 3000000, false) || '/images/stadium.jpg');
        const values = { title, excerpt, body, image, category, teamId };
        if (p.id) {
          const [article] = await db.select().from(s.news).where(eq(s.news.id, num(p, 'id')));
          if (!article) throw new Error('الخبر غير موجود');
          if (!superAdmin) ownedTeam(article.teamId!);
          await db.update(s.news).set(values).where(eq(s.news.id, article.id));
        } else {
          const [article] = await db.insert(s.news).values(values).returning();
          result.id = article.id;
        }
        await safePush('news', { title: 'خبر جديد في منصة المنار', body: values.title, href: `/news/${result.id || p.id}` }, `news:${result.id || p.id}`);
        break;
      }
      case 'news.delete': {
        const [article] = await db.select().from(s.news).where(eq(s.news.id, num(p, 'id')));
        if (article) {
          if (!superAdmin && !can('canPublishNews')) ownedTeam(article.teamId!);
          await db.delete(s.news).where(eq(s.news.id, article.id));
        }
        break;
      }
      case 'gallery.save': {
        const teamId = num(p, 'teamId');
        if (!can('canUploadHighlights')) ownedTeam(teamId);
        const type = text(p, 'type');
        if (!['image', 'video'].includes(type)) throw new Error('نوع غير صالح');
        await db.insert(s.gallery).values({ teamId, type, url: mediaUrl(text(p, 'url', 6000000)), caption: text(p, 'caption', 160) });
        break;
      }
      case 'gallery.delete': {
        const [item] = await db.select().from(s.gallery).where(eq(s.gallery.id, num(p, 'id')));
        if (item && !can('canUploadHighlights')) ownedTeam(item.teamId);
        await db.delete(s.gallery).where(eq(s.gallery.id, num(p, 'id')));
        break;
      }
      case 'comment.moderate':
        allow(['canApproveComments', 'canModeratePosts']);
        {
          const status = text(p, 'status');
          if (!['approved', 'rejected'].includes(status)) throw new Error('حالة المراجعة غير صالحة');
          await db.update(s.comments).set({ status }).where(eq(s.comments.id, num(p, 'id')));
        }
        break;
      case 'comment.delete':
        allow(['canApproveComments', 'canBanUsers']);
        await db.delete(s.comments).where(eq(s.comments.id, num(p, 'id')));
        break;
      case 'poll.save': {
        allow(['canPublishNews', 'canAccessAdmin']);
        const options = String(p.options || '').split('\n').map(v => v.trim()).filter(Boolean);
        if (options.length < 2 || options.length > 8) throw new Error('أضف من خيارين إلى ثمانية خيارات');
        const values = { question: text(p, 'question', 250), description: text(p, 'description', 500, false), active: p.active !== false, options: options.map((label, i) => ({ id: i + 1, label, votes: 0 })) };
        if (p.id) {
          const { options: _options, ...rest } = values;
          await db.update(s.polls).set(rest).where(eq(s.polls.id, num(p, 'id')));
        } else await db.insert(s.polls).values(values);
        break;
      }
      case 'poll.delete':
        allow(['canPublishNews', 'canAccessAdmin']);
        await db.delete(s.polls).where(eq(s.polls.id, num(p, 'id')));
        break;
      case 'invite.create': {
        requireSuper();
        const teamId = num(p, 'teamId');
        await findTeam(teamId);
        const token = randomBytes(24).toString('hex');
        const [invite] = await db.insert(s.invites).values({ token, teamId, expiresAt: new Date(Date.now() + 7 * 86400000) }).returning();
        result.token = token;
        break;
      }
      case 'invite.delete':
        requireSuper();
        await db.delete(s.invites).where(eq(s.invites.id, num(p, 'id')));
        break;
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
    const e = error as Error & { code?: string; cause?: { code?: string; constraint?: string; detail?: string } };
    const cause = e.cause;
    const databaseCode = cause?.code || e.code;
    const databaseFailure = /failed query|sqlstate|database|relation .* does not exist|column .* does not exist|duplicate key|violates .* constraint/i.test(e.message);
    if (currentAction === 'event.add' && databaseFailure) {
      console.error('[manar] match event database failure:', { code: databaseCode, constraint: cause?.constraint, detail: cause?.detail, message: e.message });
      const constraint = cause?.constraint ? `:${cause.constraint}` : '';
      const msg = `DATABASE_ERROR:${databaseCode || 'unknown'}${constraint}`;
      return NextResponse.json({ ok: false, error: msg, message: msg }, { status: 400 });
    }
    const duplicate = e.message.includes('unique') || e.message.includes('duplicate');
    const msg = duplicate ? 'هذا العنصر مسجل مسبقاً' : (e.message || 'حدث خطأ أثناء معالجة الطلب');
    return NextResponse.json({ ok: false, error: msg, message: msg }, { status: 400 });
  }
}

export const handleAction = POST;
