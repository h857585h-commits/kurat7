import type { Snapshot } from './data';
import { calculateTable, playerStats, positionLabels } from './stats';

export type QuizQuestion = { id: string; category: string; prompt: string; options: string[]; answer: string; explanation: string };
type QuizData = Pick<Snapshot, 'teams' | 'players' | 'playerSquads' | 'careers' | 'matches' | 'events' | 'lineups' | 'tournaments' | 'seasons' | 'news' | 'referees'> & Partial<Pick<Snapshot, 'news' | 'referees'>>;

function choices(answer: string, decoys: string[]): string[] {
  const options = [...new Set([answer, ...decoys].filter(Boolean))];
  for (const fallback of ['ماكو خيار ثاني', 'غير ذلك', 'معلومة غير مسجلة']) {
    if (options.length >= 4) break;
    if (!options.includes(fallback) && fallback !== answer) options.push(fallback);
  }
  return options.slice(0, 4);
}

export function buildQuiz(data: QuizData): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const publicTeams = data.teams.filter(team => team.approved);
  const publicTeamIds = new Set(publicTeams.map(team => team.id));
  const publicMatches = data.matches.filter(match => publicTeamIds.has(match.homeId) && publicTeamIds.has(match.awayId));
  const publicPlayers = data.players.filter(player => player.teamId === null || publicTeamIds.has(player.teamId) || data.playerSquads.some(link => link.playerId === player.id && link.active && publicTeamIds.has(link.teamId)));
  const publicTournaments = data.tournaments.filter(tournament => tournament.teamIds.some(id => publicTeamIds.has(id)) || publicMatches.some(match => match.tournamentId === tournament.id));
  const teamName = (id: number | null) => publicTeams.find(team => team.id === id)?.name || 'فريق';
  const tournamentName = (id: number | null) => publicTournaments.find(tournament => tournament.id === id)?.name || 'بطولة غير محددة';
  const finished = publicMatches.filter(match => match.status === 'finished');
  const scoreOptions = ['0 - 0', '1 - 0', '0 - 1', '2 - 1', '1 - 2', '2 - 0', '0 - 2'];

  for (const match of finished.slice(0, 1)) {
    const answer = `${match.homeScore} - ${match.awayScore}`;
    questions.push({ id: `match-${match.id}`, category: 'نتائج المباريات', prompt: `شنو كانت نتيجة مباراة ${teamName(match.homeId)} و${teamName(match.awayId)}؟`, options: choices(answer, scoreOptions.filter(option => option !== answer)), answer, explanation: `${tournamentName(match.tournamentId)}: ${teamName(match.homeId)} ${answer} ${teamName(match.awayId)} بتاريخ ${match.date}.` });
  }

  const table = calculateTable(finished, publicTeams).filter(row => row.played > 0);
  if (table.length) {
    const leader = table[0]; const answer = teamName(leader.teamId);
    questions.push({ id: `leader-${leader.teamId}`, category: 'الترتيب', prompt: 'حسب نتائج المباريات المنتهية المسجلة، منو متصدر جدول الفرق؟', options: choices(answer, table.slice(1).map(row => teamName(row.teamId))), answer, explanation: `${answer} متصدر بالبيانات الحالية برصيد ${leader.points} نقطة من ${leader.played} مباراة.` });
  }

  const stats = playerStats({ ...data, players: publicPlayers, matches: publicMatches, events: data.events.filter(event => publicTeamIds.has(event.teamId) && publicMatches.some(match => match.id === event.matchId)), lineups: data.lineups.filter(lineup => publicTeamIds.has(lineup.teamId)), playerSquads: data.playerSquads.filter(link => publicTeamIds.has(link.teamId)) });
  const scorers = stats.filter(player => player.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists);
  if (scorers.length) {
    const leader = scorers[0];
    questions.push({ id: `scorer-${leader.id}`, category: 'الهدافون', prompt: 'حسب إحصاءات الموقع الحالية، منو أكثر لاعب مسجل أهداف؟', options: choices(leader.name, scorers.slice(1).map(player => player.name)), answer: leader.name, explanation: `${leader.name} مسجل ${leader.goals} هدف و${leader.assists} تمريرة حاسمة حسب الأحداث المسجلة.` });
  }

  const oldestTeam = [...publicTeams].filter(team => team.founded).sort((a, b) => a.founded - b.founded)[0];
  if (oldestTeam && publicTeams.length > 1) {
    questions.push({ id: `team-founded-${oldestTeam.id}`, category: 'تاريخ الفرق', prompt: 'أي فريق من المسجلين تأسس أولاً؟', options: choices(oldestTeam.name, publicTeams.filter(team => team.id !== oldestTeam.id).map(team => team.name)), answer: oldestTeam.name, explanation: `${oldestTeam.name} تأسس سنة ${oldestTeam.founded}.` });
  }

  const player = publicPlayers.find(item => item.name && item.number > 0);
  if (player) {
    const primary = teamName(player.teamId);
    const otherNumbers = [...new Set(publicPlayers.map(item => String(item.number)).filter(number => number !== String(player.number)))];
    questions.push({ id: `player-number-${player.id}`, category: 'معلومات اللاعبين', prompt: `شنو رقم قميص ${player.name} المسجل في المنصة؟`, options: choices(String(player.number), otherNumbers), answer: String(player.number), explanation: `${player.name} يلعب بالمركز ${positionLabels[player.position] || player.position} ويمثل ${primary} أساسياً.` });
  }

  const tournament = publicTournaments.find(item => item.status !== 'archived');
  if (tournament) {
    const format = ({ league: 'دوري', cup: 'كأس', groups: 'مجموعات' } as Record<string, string>)[tournament.format] || tournament.format;
    questions.push({ id: `tournament-format-${tournament.id}`, category: 'البطولات', prompt: `شنو نظام بطولة ${tournament.name}؟`, options: choices(format, ['دوري', 'كأس', 'مجموعات'].filter(value => value !== format)), answer: format, explanation: `بطولة ${tournament.name} لموسم ${tournament.seasonLabel || tournament.season} بنظام ${format}.` });
  }

  const upcoming = publicMatches.find(match => match.status === 'scheduled');
  if (upcoming && upcoming.stadium) {
    questions.push({ id: `upcoming-${upcoming.id}`, category: 'المواعيد والملاعب', prompt: `وين تنلعب المباراة القادمة بين ${teamName(upcoming.homeId)} و${teamName(upcoming.awayId)}؟`, options: choices(upcoming.stadium, publicMatches.filter(match => match.id !== upcoming.id).map(match => match.stadium)), answer: upcoming.stadium, explanation: `الموعد المسجل ${upcoming.date} الساعة ${upcoming.time} في ${upcoming.stadium}.` });
  }

  const archived = data.seasons.flatMap(season => season.summary.map(summary => ({ season: season.name, ...summary }))).find(summary => summary.champion);
  if (archived) {
    questions.push({ id: `champion-${archived.tournament}`, category: 'أرشيف المواسم', prompt: `منو بطل ${archived.tournament} في ${archived.season}؟`, options: choices(archived.champion, archived.table.map(row => row.team).filter(team => team !== archived.champion)), answer: archived.champion, explanation: `حسب أرشيف المنصة، ${archived.champion} حقق البطولة. الهدافون المسجلون: ${archived.scorers.slice(0, 3).map(scorer => `${scorer.name} (${scorer.goals})`).join('، ') || 'غير متوفرون'}.` });
  }

  const publishedLineup = data.lineups.find(lineup => lineup.published && publicTeamIds.has(lineup.teamId) && lineup.positions.length > 0);
  if (publishedLineup) {
    const match = publicMatches.find(item => item.id === publishedLineup.matchId);
    questions.push({ id: `formation-${publishedLineup.id}`, category: 'التشكيلات', prompt: `شنو الخطة المنشورة لفريق ${teamName(publishedLineup.teamId)}؟`, options: choices(publishedLineup.formation, ['4-4-2', '3-5-2', '4-2-3-1'].filter(value => value !== publishedLineup.formation)), answer: publishedLineup.formation, explanation: `التشكيلة المنشورة لمباراة ${match ? `${teamName(match.homeId)} × ${teamName(match.awayId)}` : 'المباراة'} تضم ${publishedLineup.positions.length} لاعباً.` });
  }

  const assistLeader = [...stats].filter(player => player.assists > 0).sort((a, b) => b.assists - a.assists)[0];
  if (assistLeader) {
    questions.push({ id: `assist-leader-${assistLeader.id}`, category: 'صنّاع اللعب', prompt: 'حسب بيانات الأحداث، منو أكثر لاعب مسجل تمريرات حاسمة؟', options: choices(assistLeader.name, stats.filter(player => player.id !== assistLeader.id).map(player => player.name)), answer: assistLeader.name, explanation: `${assistLeader.name} لديه ${assistLeader.assists} تمريرة حاسمة مسجلة.` });
  }

  const motmMatch = finished.find(match => match.motmPlayerId && publicPlayers.some(player => player.id === match.motmPlayerId));
  if (motmMatch?.motmPlayerId) {
    const motmPlayer = publicPlayers.find(player => player.id === motmMatch.motmPlayerId)!;
    questions.push({ id: `motm-${motmMatch.id}`, category: 'نجوم المباريات', prompt: `منو اختير رجل المباراة في لقاء ${teamName(motmMatch.homeId)} و${teamName(motmMatch.awayId)}؟`, options: choices(motmPlayer.name, publicPlayers.filter(player => player.id !== motmPlayer.id).map(player => player.name)), answer: motmPlayer.name, explanation: `${motmPlayer.name} مسجل رجل المباراة في بيانات اللقاء.` });
  }

  const latestNews = data.news?.[0];
  if (latestNews) {
    questions.push({ id: `news-${latestNews.id}`, category: 'الأخبار', prompt: 'أي عنوان هو الخبر الأحدث المسجل في المنصة؟', options: choices(latestNews.title, (data.news || []).slice(1).map(item => item.title)), answer: latestNews.title, explanation: `الخبر بعنوان «${latestNews.title}»${latestNews.category ? ` ضمن ${latestNews.category}` : ''}.` });
  }

  const referee = data.referees?.[0];
  if (referee) {
    const role = referee.officialStatus === 'assistant' ? 'حكم مساعد' : referee.officialStatus === 'var' ? 'حكم VAR' : 'حكم ساحة';
    questions.push({ id: `referee-${referee.id}`, category: 'الحكام', prompt: `شنو الصفة المسجلة للحكم ${referee.name}؟`, options: choices(role, ['حكم ساحة', 'حكم مساعد', 'حكم VAR'].filter(item => item !== role)), answer: role, explanation: `${referee.name} مسجل ضمن ${referee.leagueName || 'طاقم التحكيم'}.` });
  }

  const general: QuizQuestion[] = [
    { id: 'football-1', category: 'معلومات كروية', prompt: 'كم لاعب يبدأ المباراة داخل الملعب لكل فريق بكرة القدم؟', options: ['10', '11', '12', '9'], answer: '11', explanation: 'الفريق يبدأ المباراة بأحد عشر لاعباً، ومن ضمنهم حارس المرمى.' },
    { id: 'football-2', category: 'معلومات كروية', prompt: 'شنو لون البطاقة اللي تعني طرد اللاعب؟', options: ['صفراء', 'زرقاء', 'حمراء', 'خضراء'], answer: 'حمراء', explanation: 'البطاقة الحمراء تعني طرد اللاعب من المباراة.' },
    { id: 'football-3', category: 'معلومات كروية', prompt: 'كم نقطة يحصل الفريق عادةً إذا فاز بمباراة دوري؟', options: ['نقطة', 'نقطتان', 'ثلاث نقاط', 'أربع نقاط'], answer: 'ثلاث نقاط', explanation: 'نظام الدوري الشائع يمنح الفائز ثلاث نقاط.' },
  ];
  return [...questions, ...general];
}
