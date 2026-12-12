import { db } from '@/db';
import * as s from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import manarData from '../../scripts/manar-2026.json';

export function dateKey(date = new Date()) { 
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10); 
}
export function shiftDate(days: number) { 
  const d = new Date(); 
  d.setDate(d.getDate() + days); 
  return dateKey(d); 
}

export function seedEnabled() { return false; }

const TEAMS_DEF = [
  { name: 'النسور', shortName: 'النسور', neighborhood: 'ناحية المنار', founded: 1981, stadium: 'ملعب المنار الشعبي', manager: 'علي حازم', color: '#10b981', awayColor: '#ffffff' },
  { name: 'الاتحاد', shortName: 'الاتحاد', neighborhood: 'ناحية المنار', founded: 1980, stadium: 'ملعب المنار', manager: 'إدارة الاتحاد', color: '#f59e0b', awayColor: '#ffffff' },
  { name: 'الحدود', shortName: 'الحدود', neighborhood: 'ناحية المنار', founded: 1998, stadium: 'ملعب المنار', manager: 'إدارة الحدود', color: '#3b82f6', awayColor: '#ffffff' },
  { name: 'الصقر', shortName: 'الصقر', neighborhood: 'ناحية المنار', founded: 1988, stadium: 'ملعب المنار', manager: 'إدارة الصقر', color: '#ef4444', awayColor: '#ffffff' },
  { name: 'النصر', shortName: 'النصر', neighborhood: 'ناحية المنار', founded: 2008, stadium: 'ملعب المنار', manager: 'إدارة النصر', color: '#8b5cf6', awayColor: '#ffffff' },
  { name: 'السلام', shortName: 'السلام', neighborhood: 'ناحية المنار', founded: 2005, stadium: 'ملعب المنار', manager: 'إدارة السلام', color: '#84cc16', awayColor: '#ffffff' },
  { name: 'الفرسان', shortName: 'الفرسان', neighborhood: 'ناحية المنار', founded: 2012, stadium: 'ملعب المنار', manager: 'إدارة الفرسان', color: '#06b6d4', awayColor: '#ffffff' },
  { name: 'الشباب', shortName: 'الشباب', neighborhood: 'ناحية المنار', founded: 2015, stadium: 'ملعب المنار', manager: 'إدارة الشباب', color: '#ec4899', awayColor: '#ffffff' },
  { name: 'الوحدة', shortName: 'الوحدة', neighborhood: 'ناحية المنار', founded: 2018, stadium: 'ملعب المنار', manager: 'إدارة الوحدة', color: '#f97316', awayColor: '#ffffff' },
];

const ROSTER_DEF: Record<string, { name: string; number: number; position: string }[]> = {
  'النسور': [
    { name: 'أحمد كاظم', number: 1, position: 'GK' },
    { name: 'حمزة هادي', number: 4, position: 'DEF' },
    { name: 'سجاد رعد', number: 5, position: 'DEF' },
    { name: 'علي جبار', number: 3, position: 'DEF' },
    { name: 'مهند جاسم', number: 2, position: 'DEF' },
    { name: 'كرار شاكر', number: 8, position: 'MID' },
    { name: 'حيدر عبد الرضا', number: 10, position: 'MID' },
    { name: 'ياسر عمار', number: 7, position: 'MID' },
    { name: 'مرتضى حسين', number: 11, position: 'FW' },
    { name: 'عباس لفتة', number: 9, position: 'FW' },
    { name: 'حسين عليوي', number: 14, position: 'FW' },
    { name: 'زيد حازم', number: 12, position: 'GK' },
    { name: 'حسين جاسم', number: 15, position: 'DEF' },
    { name: 'منتظر عمار', number: 16, position: 'MID' },
    { name: 'سيف علي', number: 17, position: 'FW' },
  ],
  'الاتحاد': [
    { name: 'محمد عبد الحسين', number: 1, position: 'GK' },
    { name: 'عمار عبد الله', number: 4, position: 'DEF' },
    { name: 'ضرغام علي', number: 5, position: 'DEF' },
    { name: 'مصطفى كريم', number: 3, position: 'DEF' },
    { name: 'كرار عبد الرزاق', number: 2, position: 'DEF' },
    { name: 'أمير جواد', number: 6, position: 'MID' },
    { name: 'يحيى صادق', number: 8, position: 'MID' },
    { name: 'علي ستار', number: 10, position: 'MID' },
    { name: 'سجاد فاخر', number: 7, position: 'FW' },
    { name: 'حسين فاخر', number: 9, position: 'FW' },
    { name: 'جعفر جابر', number: 11, position: 'FW' },
    { name: 'أمجد صباح', number: 22, position: 'GK' },
    { name: 'رسول كاظم', number: 13, position: 'DEF' },
    { name: 'صادق جعفر', number: 14, position: 'MID' },
    { name: 'حسن لؤي', number: 15, position: 'FW' },
  ],
  'الحدود': [
    { name: 'حسين شاكر', number: 1, position: 'GK' },
    { name: 'قاسم محمد', number: 2, position: 'DEF' },
    { name: 'علي عبد الحسين', number: 4, position: 'DEF' },
    { name: 'محمد فاخر', number: 5, position: 'DEF' },
    { name: 'أحمد فالح', number: 3, position: 'DEF' },
    { name: 'باسم لفتة', number: 6, position: 'MID' },
    { name: 'سجاد ماجد', number: 8, position: 'MID' },
    { name: 'منتظر جاسم', number: 10, position: 'MID' },
    { name: 'حيدر رزاق', number: 7, position: 'FW' },
    { name: 'كرار فاخر', number: 9, position: 'FW' },
    { name: 'علاء حسين', number: 11, position: 'FW' },
    { name: 'ضياء حميد', number: 12, position: 'GK' },
    { name: 'مقداد حسن', number: 13, position: 'DEF' },
    { name: 'أزهر عبد الرضا', number: 14, position: 'MID' },
    { name: 'حسام كاظم', number: 15, position: 'FW' },
  ],
  'الصقر': [
    { name: 'كاظم جواد', number: 1, position: 'GK' },
    { name: 'حسين سعد', number: 4, position: 'DEF' },
    { name: 'سلام عادل', number: 5, position: 'DEF' },
    { name: 'علي كريم', number: 3, position: 'DEF' },
    { name: 'مصطفى عمار', number: 2, position: 'DEF' },
    { name: 'محمد حامد', number: 6, position: 'MID' },
    { name: 'أحمد جبار', number: 8, position: 'MID' },
    { name: 'سجاد كاظم', number: 10, position: 'MID' },
    { name: 'حيدر صباح', number: 7, position: 'FW' },
    { name: 'عباس ناصر', number: 9, position: 'FW' },
    { name: 'ليث فاخر', number: 11, position: 'FW' },
    { name: 'عقيل حميد', number: 21, position: 'GK' },
    { name: 'رعد جاسم', number: 14, position: 'DEF' },
    { name: 'موسى جعفر', number: 15, position: 'MID' },
    { name: 'أسعد جواد', number: 16, position: 'FW' },
  ],
  'النصر': [
    { name: 'باقر هادي', number: 1, position: 'GK' },
    { name: 'وسام كاظم', number: 4, position: 'DEF' },
    { name: 'علي باسم', number: 5, position: 'DEF' },
    { name: 'ماجد عبد الحسين', number: 3, position: 'DEF' },
    { name: 'أحمد جواد', number: 2, position: 'DEF' },
    { name: 'سجاد حيدر', number: 8, position: 'MID' },
    { name: 'حسين فلاح', number: 6, position: 'MID' },
    { name: 'كرار لفتة', number: 10, position: 'MID' },
    { name: 'حمزة ستار', number: 7, position: 'FW' },
    { name: 'علي عبد الله', number: 9, position: 'FW' },
    { name: 'مرتضى سعد', number: 11, position: 'FW' },
    { name: 'حيدر فاخر', number: 22, position: 'GK' },
    { name: 'عصام كريم', number: 13, position: 'DEF' },
    { name: 'نجم عبد الرضا', number: 14, position: 'MID' },
    { name: 'يوسف صادق', number: 15, position: 'FW' },
  ],
  'السلام': [
    { name: 'مهدي صالح', number: 1, position: 'GK' },
    { name: 'عمار حامد', number: 3, position: 'DEF' },
    { name: 'حسين جابر', number: 4, position: 'DEF' },
    { name: 'كرار رزاق', number: 5, position: 'DEF' },
    { name: 'أمير فاخر', number: 2, position: 'DEF' },
    { name: 'علي هادي', number: 6, position: 'MID' },
    { name: 'سجاد عبد الحسين', number: 8, position: 'MID' },
    { name: 'عباس كاظم', number: 10, position: 'MID' },
    { name: 'أحمد عبد الله', number: 7, position: 'FW' },
    { name: 'محمد حازم', number: 9, position: 'FW' },
    { name: 'مصطفى عادل', number: 11, position: 'FW' },
    { name: 'ليث جاسم', number: 12, position: 'GK' },
    { name: 'حيدر مجيد', number: 14, position: 'DEF' },
    { name: 'جواد كاظم', number: 15, position: 'MID' },
    { name: 'سلمان داود', number: 16, position: 'FW' },
  ],
  'الفرسان': [
    { name: 'أحمد عبد الرضا', number: 1, position: 'GK' },
    { name: 'ضياء كاظم', number: 4, position: 'DEF' },
    { name: 'حسين صبيح', number: 5, position: 'DEF' },
    { name: 'علي ماجد', number: 3, position: 'DEF' },
    { name: 'سجاد جواد', number: 2, position: 'DEF' },
    { name: 'كرار حازم', number: 6, position: 'MID' },
    { name: 'محمد سعد', number: 8, position: 'MID' },
    { name: 'أمير ستار', number: 10, position: 'MID' },
    { name: 'حيدر لفتة', number: 7, position: 'FW' },
    { name: 'مصطفى فاخر', number: 9, position: 'FW' },
    { name: 'عباس حيدر', number: 11, position: 'FW' },
    { name: 'سامر حميد', number: 22, position: 'GK' },
    { name: 'مرتضى كريم', number: 13, position: 'DEF' },
    { name: 'ياسر هادي', number: 14, position: 'MID' },
    { name: 'قاسم جاسم', number: 15, position: 'FW' },
  ],
  'الشباب': [
    { name: 'سجاد كريم', number: 1, position: 'GK' },
    { name: 'علي صادق', number: 2, position: 'DEF' },
    { name: 'حميد فالح', number: 4, position: 'DEF' },
    { name: 'أحمد فاخر', number: 5, position: 'DEF' },
    { name: 'حسين ستار', number: 3, position: 'DEF' },
    { name: 'محمد جاسم', number: 6, position: 'MID' },
    { name: 'كرار هادي', number: 8, position: 'MID' },
    { name: 'أمير عبد الحسين', number: 10, position: 'MID' },
    { name: 'حيدر عمار', number: 7, position: 'FW' },
    { name: 'عباس فاضل', number: 9, position: 'FW' },
    { name: 'منتظر كاظم', number: 11, position: 'FW' },
    { name: 'يوسف حامد', number: 12, position: 'GK' },
    { name: 'رسول عبد الرضا', number: 14, position: 'DEF' },
    { name: 'باسم جواد', number: 15, position: 'MID' },
    { name: 'ضرغام رزاق', number: 16, position: 'FW' },
  ],
  'الوحدة': [
    { name: 'مصطفى هادي', number: 1, position: 'GK' },
    { name: 'حيدر كاظم', number: 2, position: 'DEF' },
    { name: 'عمار فاخر', number: 4, position: 'DEF' },
    { name: 'سجاد لفتة', number: 5, position: 'DEF' },
    { name: 'علي عبد الرزاق', number: 3, position: 'DEF' },
    { name: 'حسين جودا', number: 6, position: 'MID' },
    { name: 'محمد جودا', number: 89, position: 'FW' },
    { name: 'محمد عليوي', number: 17, position: 'MID' },
    { name: 'حسين كريم', number: 23, position: 'DEF' },
    { name: 'أحمد محمد', number: 70, position: 'FW' },
    { name: 'سجاد عداي', number: 80, position: 'MID' },
    { name: 'عدنان ثامر', number: 89, position: 'DEF' },
    { name: 'محمد لفتة', number: 96, position: 'FW' },
    { name: 'حميد سعد', number: 8, position: 'DEF' },
    { name: 'مؤمل حسين', number: 9, position: 'MID' },
    { name: 'مقتدى دديدا', number: 10, position: 'FW' },
    { name: 'مقتدى دديدا (2)', number: 11, position: 'MID' },
    { name: 'محمد علي فاضل', number: 12, position: 'DEF' },
    { name: 'محمد بوب', number: 13, position: 'FW' },
    { name: 'عباس سالم', number: 14, position: 'MID' },
    { name: 'عباس عطية', number: 15, position: 'DEF' },
    { name: 'حسن محمد', number: 16, position: 'GK' },
  ],
};
let executed = false;

export async function ensureSeeded() {
  if (!seedEnabled()) return;
  if (executed) return;
  executed = true;
  
  try {
    const [existing] = await db.select({ count: sql<number>`count(*)` }).from(s.matches);
    if (Number(existing?.count || 0) >= 21) {
      return;
    }

    await db.execute(sql`DELETE FROM match_events;`);
    await db.execute(sql`DELETE FROM matches;`);
    await db.execute(sql`DELETE FROM players;`);
    await db.execute(sql`DELETE FROM tournaments WHERE name = 'دوري المنار للمحترفين 2026';`);

    const teamMap = new Map<string, number>();
    for (const t of TEAMS_DEF) {
      const [existingTeam] = await db
        .select({ id: s.teams.id })
        .from(s.teams)
        .where(eq(s.teams.name, t.name))
        .limit(1);

      if (existingTeam) {
        teamMap.set(t.name, existingTeam.id);
      } else {
        const [created] = await db.insert(s.teams).values(t).returning({ id: s.teams.id });
        teamMap.set(t.name, created.id);
      }
    }

    const playerMap = new Map<string, number>();
    for (const [teamName, roster] of Object.entries(ROSTER_DEF)) {
      const teamId = teamMap.get(teamName);
      if (!teamId) continue;

      for (const p of roster) {
        const [created] = await db
          .insert(s.players)
          .values({
            name: p.name,
            number: p.number,
            position: p.position,
            age: 22,
            teamId,
          })
          .returning({ id: s.players.id });

        playerMap.set(`${teamId}_${p.name}`, created.id);
      }
    }

    const [tournament] = await db
      .insert(s.tournaments)
      .values({
        name: 'دوري المنار للمحترفين 2026',
        season: '2026-2027',
        format: 'league',
        year: 2026,
        status: 'active',
        currentRound: 'الجولة السابعة',
        teamCount: 9,
        description: 'البطولة الرسمية لأندية وفرق ناحية المنار لموسم 2026',
      })
      .returning();

    const refereeMap = new Map<string, number>();
    for (const ref of manarData.referees) {
      const [created] = await db
        .insert(s.referees)
        .values({
          name: ref.name,
          role: ref.role,
          badge: ref.badge,
          experienceYears: 5,
        })
        .returning({ id: s.referees.id });
      refereeMap.set(ref.name, created.id);
    }

    for (const m of manarData.matches) {
      const homeId = teamMap.get(m.homeTeam);
      const awayId = teamMap.get(m.awayTeam);
      if (!homeId || !awayId) continue;

      const [createdMatch] = await db
        .insert(s.matches)
        .values({
          id: m.id,
          tournamentId: tournament.id,
          homeId,
          awayId,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          status: 'finished',
          date: m.date,
          time: m.time,
          stadium: m.stadium,
          round: m.round,
          stage: 'league',
          sheetNumber: m.sheetNumber,
          supervisor: m.supervisor,
          refereeNames: m.refereeNames,
          refereeId: refereeMap.get(m.refereeNames[0] || ''),
        })
        .returning({ id: s.matches.id });

      for (const ev of m.events) {
        const teamId = ev.team === m.homeTeam ? homeId : awayId;
        const playerId = playerMap.get(`${teamId}_${ev.player}`);

        await db.insert(s.matchEvents).values({
          matchId: createdMatch.id,
          teamId,
          playerId: playerId || null,
          recordedName: ev.player,
          type: ev.type,
          minute: ev.minute,
        });
      }
    }
  } catch (e) {
    console.error('Seed execution error:', e);
  }
}
