import type { Snapshot } from './data';
import { calculateTable, playerStats } from './stats';

export type QuizQuestion = { id: string; category: string; prompt: string; options: string[]; answer: string; explanation: string };

function choices(answer: string, decoys: string[]): string[] {
  const options = [...new Set([answer, ...decoys])];
  for (const fallback of ['ماكو خيار ثاني', 'غير ذلك', 'معلومة غير مسجلة']) {
    if (options.length >= 4) break;
    if (!options.includes(fallback) && fallback !== answer) options.push(fallback);
  }
  return options.slice(0, 4);
}

export function buildQuiz(data: Pick<Snapshot, 'teams' | 'players' | 'matches' | 'events' | 'lineups' | 'playerSquads' | 'tournaments'>): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const finished = data.matches.filter(match => match.status === 'finished');
  const teamName = (id: number) => data.teams.find(team => team.id === id)?.name || 'فريق';
  const availableScores = [...new Set(finished.map(match => `${match.homeScore} - ${match.awayScore}`))];
  const scoreDecoys = ['0 - 0', '1 - 0', '0 - 1', '2 - 1', '1 - 2'].filter(score => !availableScores.includes(score));
  for (const match of finished.slice(0, 4)) {
    const answer = `${match.homeScore} - ${match.awayScore}`;
    questions.push({
      id: `match-${match.id}`,
      category: 'نتائج المباريات',
      prompt: `شنو كانت نتيجة مباراة ${teamName(match.homeId)} و${teamName(match.awayId)}؟`,
      options: choices(answer, scoreDecoys),
      answer,
      explanation: `المباراة انتهت ${teamName(match.homeId)} ${answer} ${teamName(match.awayId)}.`,
    });
  }

  const table = calculateTable(finished, data.teams).filter(row => row.played > 0);
  if (table.length) {
    const leader = table[0];
    const answer = teamName(leader.teamId);
    const otherTeams = table.slice(1).map(row => teamName(row.teamId));
    questions.push({ id: `leader-${leader.teamId}`, category: 'الترتيب', prompt: 'حسب نتائج المباريات المنتهية المسجلة، منو متصدر جدول الفرق؟', options: choices(answer, otherTeams), answer, explanation: `${answer} متصدر بالبيانات الحالية برصيد ${leader.points} نقطة من ${leader.played} مباراة.` });
  }

  const stats = playerStats(data).filter(player => player.goals > 0).sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
  if (stats.length) {
    const leader = stats[0];
    const answer = leader.name;
    questions.push({ id: `scorer-${leader.id}`, category: 'الهدافون', prompt: 'حسب إحصاءات الموقع الحالية، منو أكثر لاعب مسجل أهداف؟', options: choices(answer, stats.slice(1).map(player => player.name)), answer, explanation: `${answer} مسجل ${leader.goals} هدف حسب الأحداث المسجلة بالموقع.` });
  }

  questions.push(
      { id: 'football-1', category: 'معلومات كروية', prompt: 'كم لاعب يبدأ المباراة داخل الملعب لكل فريق بكرة القدم؟', options: ['10', '11', '12', '9'], answer: '11', explanation: 'الفريق يبدأ المباراة بأحد عشر لاعباً، ومن ضمنهم حارس المرمى.' },
      { id: 'football-2', category: 'معلومات كروية', prompt: 'شنو لون البطاقة اللي تعني طرد اللاعب؟', options: ['صفراء', 'زرقاء', 'حمراء', 'خضراء'], answer: 'حمراء', explanation: 'البطاقة الحمراء تعني طرد اللاعب من المباراة.' },
      { id: 'football-3', category: 'معلومات كروية', prompt: 'كم نقطة يحصل الفريق عادةً إذا فاز بمباراة دوري؟', options: ['نقطة', 'نقطتان', 'ثلاث نقاط', 'أربع نقاط'], answer: 'ثلاث نقاط', explanation: 'نظام الدوري الشائع يمنح الفائز ثلاث نقاط.' },
  );
  return questions;
}
