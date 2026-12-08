import { db } from '@/db';
import * as s from '@/db/schema';
import { eq } from 'drizzle-orm';
import manarData from '../../scripts/manar-2026.json';

export function dateKey(date = new Date()) { 
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10); 
}
export function shiftDate(days: number) { 
  const d = new Date(); 
  d.setDate(d.getDate() + days); 
  return dateKey(d); 
}
export function seedEnabled() { return true; }

const TEAMS_DEF = [
  { name: 'النسور', shortName: 'النسور', neighborhood: 'ناحية المنار', founded: 1981, stadium: 'ملعب المنار الشعبي', manager: 'علي حازم', color: '#10b981', awayColor: '#ffffff' },
  { name: 'الحدود', shortName: 'الحدود', neighborhood: 'ناحية المنار', founded: 2010, stadium: 'ملعب المنار', manager: 'إدارة الحدود', color: '#3b82f6', awayColor: '#ffffff' },
  { name: 'الاتحاد', shortName: 'الاتحاد', neighborhood: 'ناحية المنار', founded: 2005, stadium: 'ملعب المنار', manager: 'إدارة الاتحاد', color: '#f59e0b', awayColor: '#ffffff' },
  { name: 'الصقر', shortName: 'الصقر', neighborhood: 'ناحية المنار', founded: 2012, stadium: 'ملعب المنار', manager: 'إدارة الصقر', color: '#ef4444', awayColor: '#ffffff' },
  { name: 'النصر', shortName: 'النصر', neighborhood: 'ناحية المنار', founded: 2008, stadium: 'ملعب المنار', manager: 'إدارة النصر', color: '#8b5cf6', awayColor: '#ffffff' },
  { name: 'الميلاد', shortName: 'الميلاد', neighborhood: 'ناحية المنار', founded: 2015, stadium: 'ملعب المنار', manager: 'إدارة الميلاد', color: '#06b6d4', awayColor: '#ffffff' },
  { name: 'السلام', shortName: 'السلام', neighborhood: 'ناحية المنار', founded: 2011, stadium: 'ملعب المنار', manager: 'إدارة السلام', color: '#84cc16', awayColor: '#ffffff' },
  { name: 'الوحدة', shortName: 'الوحدة', neighborhood: 'ناحية المنار', founded: 2014, stadium: 'ملعب المنار', manager: 'إدارة الوحدة', color: '#ec4899', awayColor: '#ffffff' },
  { name: 'الخلود', shortName: 'الخلود', neighborhood: 'ناحية المنار', founded: 2016, stadium: 'ملعب المنار', manager: 'إدارة الخلود', color: '#64748b', awayColor: '#ffffff' },
];

let executed = false;

export async function ensureSeeded() {
  if (executed) return;
  executed = true;

  try {
    // 1. التحقق من عدم وجود البطولة مسبقاً لمنع التكرار
    const [existingTour] = await db
      .select({ id: s.tournaments.id })
      .from(s.tournaments)
      .where(eq(s.tournaments.name, 'دوري المنار للمحترفين 2026'))
      .limit(1);

    if (existingTour) return;

    // 2. إدراج أو مطابقة فرق المنار الـ 9
    const teamMap = new Map<string, number>();
    for (const t of TEAMS_DEF) {
      const [existing] = await db
        .select({ id: s.teams.id })
        .from(s.teams)
        .where(eq(s.teams.name, t.name))
        .limit(1);

      if (existing) {
        teamMap.set(t.name, existing.id);
      } else {
        const [inserted] = await db
          .insert(s.teams)
          .values({
            name: t.name,
            shortName: t.shortName,
            neighborhood: t.neighborhood,
            founded: t.founded,
            stadium: t.stadium,
            manager: t.manager,
            color: t.color,
            awayColor: t.awayColor,
            approved: true,
            emblem: 'shield',
            bio: '',
            achievements: [],
            logo: '',
          })
          .returning({ id: s.teams.id });
        if (inserted) teamMap.set(t.name, inserted.id);
      }
    }

    const allTeamIds = Array.from(teamMap.values());

    // 3. إنشاء البطولة: دوري المنار للمحترفين 2026
    const [tour] = await db
      .insert(s.tournaments)
      .values({
        name: 'دوري المنار للمحترفين 2026',
        format: 'league',
        season: '2026',
        status: 'active',
        startDate: '2026-10-30',
        description: 'دوري رابطة المنار للمحترفين 2026 بمشاركة 9 فرق شعبية',
        teamIds: allTeamIds,
      })
      .returning({ id: s.tournaments.id });

    const tourId = tour?.id || 1;

    // 4. إدراج حكام المنار الـ 43
    const [hasRef] = await db.select({ id: s.referees.id }).from(s.referees).limit(1);
    if (!hasRef) {
      for (const r of manarData.referees) {
        await db.insert(s.referees).values({
          name: r.name,
          age: r.age,
          phone: '',
          leagueName: 'رابطة المنار الرياضية',
          officialStatus: 'official',
          photo: '',
          badgeNumber: '',
        });
      }
    }

    // 5. استخراج وإدراج اللاعبين أصحاب الأهداف والبطاقات ونجوم المباريات
    const playerMap = new Map<string, number>();

    for (const m of manarData.matches) {
      const homeId = teamMap.get(m.home);
      const awayId = teamMap.get(m.away);

      // الأهداف
      for (const [tName, goals] of Object.entries(m.goals || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const g of (goals as string[])) {
          if (!g || g === 'هدف عكسي') continue;
          const key = `${g}_${tId}`;
          if (!playerMap.has(key)) {
            const [p] = await db.insert(s.players).values({
              name: g,
              teamId: tId,
              age: 24,
              position: 'FW',
              number: 10,
              photo: '',
              bio: '',
            }).returning({ id: s.players.id });
            if (p) playerMap.set(key, p.id);
          }
        }
      }

      // البطاقات
      for (const [tName, cards] of Object.entries(m.cards || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const [cName] of (cards as [string, string][])) {
          if (!cName) continue;
          const key = `${cName}_${tId}`;
          if (!playerMap.has(key)) {
            const [p] = await db.insert(s.players).values({
              name: cName,
              teamId: tId,
              age: 25,
              position: 'MID',
              number: 8,
              photo: '',
              bio: '',
            }).returning({ id: s.players.id });
            if (p) playerMap.set(key, p.id);
          }
        }
      }

      // نجم المباراة
      if (m.motm && m.motm !== '—') {
        const cleaned = m.motm.replace(/\s*\(.*?\)/, '').trim();
        const candTeamId = m.motm.includes(m.home) ? homeId : awayId;
        if (cleaned && candTeamId) {
          const key = `${cleaned}_${candTeamId}`;
          if (!playerMap.has(key)) {
            const [p] = await db.insert(s.players).values({
              name: cleaned,
              teamId: candTeamId,
              age: 24,
              position: 'MID',
              number: 7,
              photo: '',
              bio: '',
            }).returning({ id: s.players.id });
            if (p) playerMap.set(key, p.id);
          }
        }
      }
    }

    // 6. إدراج المباريات الـ 21 بكامل تفاصيلها وأحداثها
    for (const m of manarData.matches) {
      const homeId = teamMap.get(m.home);
      const awayId = teamMap.get(m.away);
      if (!homeId || !awayId) continue;

      let motmId: number | null = null;
      if (m.motm && m.motm !== '—') {
        const cleaned = m.motm.replace(/\s*\(.*?\)/, '').trim();
        const candTeamId = m.motm.includes(m.home) ? homeId : awayId;
        motmId = playerMap.get(`${cleaned}_${candTeamId}`) || null;
      }

      const [createdMatch] = await db.insert(s.matches).values({
        homeId,
        awayId,
        tournamentId: tourId,
        date: m.date,
        time: m.time || '15:00',
        stadium: 'ملعب المنار',
        status: 'finished',
        homeScore: m.hs,
        awayScore: m.aws,
        minute: 90,
        round: `الجولة ${Math.ceil(m.sheet / 4)}`,
        stage: 'league',
        sheetNumber: m.sheet,
        supervisor: m.supervisor || '',
        refereeNames: m.referees || [],
        motmPlayerId: motmId,
        report: m.sourceReport || '',
      }).returning({ id: s.matches.id });

      if (!createdMatch) continue;
      const matchId = createdMatch.id;

      // أهداف المباراة
      for (const [tName, goals] of Object.entries(m.goals || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const g of (goals as string[])) {
          const isOwn = g === 'هدف عكسي';
          const pId = isOwn ? null : playerMap.get(`${g}_${tId}`) || null;
          await db.insert(s.matchEvents).values({
            matchId,
            teamId: tId,
            playerId: pId,
            recordedName: g,
            type: isOwn ? 'own-goal' : 'goal',
            minute: 0,
          });
        }
      }

      // بطاقات المباراة
      for (const [tName, cards] of Object.entries(m.cards || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const [cName, cType] of (cards as [string, string][])) {
          const pId = playerMap.get(`${cName}_${tId}`) || null;
          await db.insert(s.matchEvents).values({
            matchId,
            teamId: tId,
            playerId: pId,
            recordedName: cName,
            type: cType === 'red' ? 'red' : 'yellow',
            minute: 0,
          });
        }
      }
    }
  } catch (err) {
    console.error('[Seed Error]', err);
  }
}
