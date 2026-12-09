import { desc, eq, inArray } from 'drizzle-orm';
import { streamResponse } from '@lovable.dev/ai-gateway';
import { db } from '@/db';
import * as s from '@/db/schema';

const KEY = '__weekly_summary';
export type WeeklySummary = { text: string; createdAt: string; matches: number; goals: number };

export async function readWeeklySummary(): Promise<WeeklySummary | null> {
  const [row] = await db.select({ labels: s.siteSettings.labels }).from(s.siteSettings).limit(1);
  try { return row?.labels?.[KEY] ? JSON.parse(row.labels[KEY]) : null; } catch { return null; }
}

/** Collects the last 7 days of finished matches + events as plain facts for the model. */
async function collectFacts() {
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const teams = await db.select({ id: s.teams.id, name: s.teams.name }).from(s.teams);
  const name = (id: number) => teams.find(t => t.id === id)?.name || 'فريق';
  const matches = await db.select({ id: s.matches.id, homeId: s.matches.homeId, awayId: s.matches.awayId, homeScore: s.matches.homeScore, awayScore: s.matches.awayScore, date: s.matches.date, round: s.matches.round, tournamentId: s.matches.tournamentId })
    .from(s.matches).where(eq(s.matches.status, 'finished')).orderBy(desc(s.matches.date));
  const week = matches.filter(m => m.date && m.date >= since);
  const list = week.length ? week : matches.slice(0, 10);
  const events = list.length ? await db.select().from(s.matchEvents).where(inArray(s.matchEvents.matchId, list.map(m => m.id))) : [];
  const playerIds = [...new Set(events.map(e => e.playerId).filter((x): x is number => !!x))];
  const players = playerIds.length ? await db.select({ id: s.players.id, name: s.players.name }).from(s.players).where(inArray(s.players.id, playerIds)) : [];
  const pname = (id: number | null) => players.find(p => p.id === id)?.name || 'لاعب';
  const tours = await db.select({ id: s.tournaments.id, name: s.tournaments.name }).from(s.tournaments);
  const lines = list.map(m => {
    const ev = events.filter(e => e.matchId === m.id).map(e => `${e.type} ${pname(e.playerId)} (${name(e.teamId)}) د${e.minute}`).join('، ');
    return `- ${tours.find(t => t.id === m.tournamentId)?.name || ''} ${m.round ? 'الجولة ' + m.round : ''} ${m.date}: ${name(m.homeId)} ${m.homeScore} - ${m.awayScore} ${name(m.awayId)}${ev ? ' | أحداث: ' + ev : ''}`;
  });
  const goals = list.reduce((n, m) => n + m.homeScore + m.awayScore, 0);
  return { lines, goals, count: list.length, recentOnly: !week.length };
}

export async function generateWeeklySummary(): Promise<WeeklySummary> {
  const facts = await collectFacts();
  if (!facts.count) throw new Error('لا توجد مباريات منتهية مسجلة بعد لإعداد الملخص');
  const stream = await streamResponse({
    model: 'openai/gpt-6-astra',
    instructions: 'أنت محلل رياضي لمنصة المنار الرياضية. اكتب بالعربية الفصحى المبسطة ملخصاً أسبوعياً مختصراً (200-350 كلمة) لأداء الفرق والمباريات اعتماداً فقط على البيانات المعطاة دون اختلاق أي معلومة. استخدم هذه العناوين: «عنوان الأسبوع»، «أبرز النتائج»، «فريق الأسبوع»، «نجم الأسبوع»، «أرقام سريعة»، «ملاحظات للإدارة». نص عادي بدون رموز ماركداون.',
    input: `${facts.recentOnly ? 'لا مباريات خلال آخر 7 أيام؛ هذه آخر المباريات المنتهية:' : 'مباريات آخر 7 أيام:'}\n${facts.lines.join('\n')}\nمجموع الأهداف: ${facts.goals}`,
  });
  let text = '';
  for await (const ev of stream) if (ev.type === 'response.output_text.delta') text += ev.delta;
  const summary: WeeklySummary = { text: text.trim(), createdAt: new Date().toISOString(), matches: facts.count, goals: facts.goals };
  const [row] = await db.select({ id: s.siteSettings.id, labels: s.siteSettings.labels }).from(s.siteSettings).limit(1);
  const labels = { ...(row?.labels || {}), [KEY]: JSON.stringify(summary) };
  if (row) await db.update(s.siteSettings).set({ labels }).where(eq(s.siteSettings.id, row.id));
  else await db.insert(s.siteSettings).values({ labels });
  return summary;
}
