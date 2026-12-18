import type { Snapshot } from './data';
import { calculateTable, positionLabels } from './stats';
import { playerRp } from './rp';

export type QuizKnowledge = Pick<Snapshot,
  'teams' | 'players' | 'playerSquads' | 'careers' | 'tournaments' | 'matches' | 'events' | 'lineups' | 'news' | 'gallery' | 'polls' | 'seasons' | 'announcements' | 'referees'
>;

const clean = (value: unknown, max = 500) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const formatType: Record<string, string> = { league: 'دوري', cup: 'كأس', groups: 'مجموعات' };
const affiliationType: Record<string, string> = { club: 'نادي شعبي', academy: 'أكاديمية', selection: 'منتخب المنطقة' };
const categoryType: Record<string, string> = { first: 'الفريق الأول', youth: 'الشباب', junior: 'الناشئين' };
const eventType: Record<string, string> = { goal: 'هدف', 'own-goal': 'هدف عكسي', yellow: 'بطاقة صفراء', red: 'بطاقة حمراء', sub: 'تبديل' };

/** A comprehensive sports-only knowledge base built afresh from the current public site snapshot. */
export function buildQuizKnowledge(data: QuizKnowledge, completedTransfers: { subjectName: string; subjectType: string; fromTeamName: string; toTeamName: string; effectiveDate: string }[] = []): string {
  const publicTeams = data.teams.filter(team => team.approved);
  const publicTeamIds = new Set(publicTeams.map(team => team.id));
  const publicMatches = data.matches.filter(match => publicTeamIds.has(match.homeId) && publicTeamIds.has(match.awayId));
  const teamName = (id: number | null | undefined) => publicTeams.find(team => team.id === id)?.name || 'غير محدد';
  const publicPlayers = data.players.filter(player => player.teamId === null || publicTeamIds.has(player.teamId) || data.playerSquads.some(link => link.playerId === player.id && link.active && publicTeamIds.has(link.teamId)));
  const publicPlayerIds = new Set(publicPlayers.map(player => player.id));
  const publicNews = data.news.filter(item => item.teamId === null || publicTeamIds.has(item.teamId));
  const publicGallery = data.gallery.filter(item => publicTeamIds.has(item.teamId));
  const publicTournaments = data.tournaments.filter(tournament => tournament.teamIds.some(id => publicTeamIds.has(id)) || publicMatches.some(match => match.tournamentId === tournament.id));
  const tournamentName = (id: number | null | undefined) => publicTournaments.find(tournament => tournament.id === id)?.name || 'مباراة ودية/غير مرتبطة';
  const stats = playerRp({ ...data, players: publicPlayers, matches: publicMatches, events: data.events.filter(event => publicTeamIds.has(event.teamId) && publicMatches.some(match => match.id === event.matchId)), lineups: data.lineups.filter(lineup => publicTeamIds.has(lineup.teamId)), playerSquads: data.playerSquads.filter(link => publicTeamIds.has(link.teamId)) });
  const playerStat = new Map(stats.map(player => [player.id, player]));
  const sections: string[] = [];

  sections.push(`الفرق (${publicTeams.length}):\n${publicTeams.map(team => {
    const achievements = Array.isArray(team.achievements) ? team.achievements.map(item => clean(item, 120)).filter(Boolean).join('؛ ') : '';
    return `#${team.id} ${clean(team.name, 100)} | الاسم المختصر: ${clean(team.shortName, 40)} | الحي: ${clean(team.neighborhood, 100)} | التأسيس: ${team.founded || 'غير مسجل'} | الملعب: ${clean(team.stadium, 120)} | المسؤول: ${clean(team.manager, 100)} | نبذة: ${clean(team.bio, 3000) || 'لا توجد'} | إنجازات: ${achievements || 'لا توجد مسجلة'} | الحالة: ${team.approved ? 'معتمد' : 'بانتظار الاعتماد'}`;
  }).join('\n') || 'لا توجد فرق مسجلة.'}`);

  sections.push(`اللاعبون وإحصاءاتهم (${publicPlayers.length}):\n${publicPlayers.map(player => {
    const stat = playerStat.get(player.id);
    const affiliations = data.playerSquads.filter(link => link.playerId === player.id && link.active).map(link => `${teamName(link.teamId)} (${affiliationType[link.affiliationType] || link.affiliationType}/${categoryType[link.squadCategory] || link.squadCategory}، موسم ${link.season})`).join('؛ ');
    const career = data.careers.filter(item => item.playerId === player.id).map(item => `${clean(item.teamName, 80)} ${item.fromYear}-${item.toYear || 'الآن'}`).join('؛ ');
    return `#${player.id} ${clean(player.name, 100)} | الفريق الأساسي: ${teamName(player.teamId)} | الارتباطات النشطة: ${affiliations || 'لا توجد'} | المركز: ${positionLabels[player.position] || clean(player.position, 40)} | الرقم: ${player.number} | العمر: ${player.age || 'غير مسجل'} | لعب: ${stat?.played ?? 0} | أهداف: ${stat?.goals ?? 0} | تمريرات حاسمة: ${stat?.assists ?? 0} | صفراء: ${stat?.yellow ?? 0} | حمراء: ${stat?.red ?? 0} | شباك نظيفة: ${stat?.cleanSheets ?? 0} | نقاط الأداء: ${stat?.rp ?? 0} | الانتصارات: ${stat?.wins ?? 0} | رجل المباراة: ${stat?.motm ?? 0} | أهداف عكسية: ${stat?.ownGoals ?? 0} | الرتبة: ${stat?.rank ?? 'غير محددة'} | فئة الأداء: ${stat?.tier.label ?? 'غير محددة'} | نبذة: ${clean(player.bio, 1500) || 'لا توجد'} | المسيرة: ${career || 'غير مسجلة'}`;
  }).join('\n') || 'لا يوجد لاعبون مسجلون.'}`);

  sections.push(`البطولات (${publicTournaments.length}):\n${publicTournaments.map(tournament => {
    const entrants = (tournament.teamIds || []).map(teamName).join('، ');
    const source = tournament.sourceTournamentId ? ` | مصدر التأهل: ${tournamentName(tournament.sourceTournamentId)}، أول ${tournament.qualifiers}، القاعدة ${tournament.qualificationRule}` : '';
    return `#${tournament.id} ${clean(tournament.name, 120)} | النظام: ${formatType[tournament.format] || tournament.format} | الموسم: ${tournament.seasonLabel || tournament.season} | الحالة: ${tournament.status} | الانطلاق: ${tournament.startDate} | الفرق: ${entrants || 'غير محددة'}${source} | وصف: ${clean(tournament.description, 3000) || 'لا يوجد'}`;
  }).join('\n') || 'لا توجد بطولات مسجلة.'}`);

  sections.push(`المباريات (${publicMatches.length}):\n${publicMatches.map(match => {
    const events = data.events.filter(event => event.matchId === match.id && publicTeamIds.has(event.teamId)).map(event => `${eventType[event.type] || event.type}: ${clean(event.recordedName, 90) || publicPlayers.find(player => player.id === event.playerId)?.name || 'لاعب'} (${teamName(event.teamId)})، الدقيقة ${event.minute}${event.assistId ? `، صناعة ${publicPlayers.find(player => player.id === event.assistId)?.name || 'لاعب'}` : ''}`).join('؛ ');
    const lineups = data.lineups.filter(lineup => lineup.matchId === match.id && lineup.published && publicTeamIds.has(lineup.teamId)).map(lineup => `${teamName(lineup.teamId)} ${lineup.formation}: ${lineup.positions.filter(position => publicPlayerIds.has(position.playerId)).map(position => publicPlayers.find(player => player.id === position.playerId)?.name || 'لاعب غير معروف').join('، ')}`).join(' | ');
    const motm = match.motmPlayerId ? publicPlayers.find(player => player.id === match.motmPlayerId)?.name || 'غير معروف' : '';
    return `#${match.id} ${tournamentName(match.tournamentId)} | ${teamName(match.homeId)} ${match.homeScore}-${match.awayScore} ${teamName(match.awayId)} | الحالة: ${match.status} | التاريخ والوقت: ${match.date} ${match.time} | الملعب: ${clean(match.stadium, 120)} | الجولة/الدور/المجموعة: ${clean(match.round, 40)}/${clean(match.stage, 40)}/${clean(match.group, 40)} | الدقيقة: ${match.minute} | ركلات الترجيح: ${match.penaltyHome ?? '—'}-${match.penaltyAway ?? '—'} | الحكم: ${clean(match.referee, 100) || 'غير مسجل'} | الحكام: ${(match.refereeNames || []).map(name => clean(name, 80)).join('، ')} | المراقب: ${clean(match.supervisor, 80) || 'غير مسجل'} | رجل المباراة: ${motm || 'غير محدد'} | الأحداث: ${events || 'لا توجد أحداث مسجلة'} | التشكيلات المنشورة: ${lineups || 'غير منشورة'} | التقرير: ${clean(match.report, 6000) || 'لا يوجد'}`;
  }).join('\n') || 'لا توجد مباريات مسجلة.'}`);

  sections.push(`ترتيب الفرق في كل بطولة (من المباريات المنتهية فقط):\n${publicTournaments.map(tournament => {
    const table = calculateTable(publicMatches.filter(match => match.tournamentId === tournament.id), publicTeams).filter(row => row.played > 0);
    return table.length ? `${tournament.name} (${tournament.seasonLabel || tournament.season}): ${table.map((row, index) => `${index + 1}. ${teamName(row.teamId)}، ${row.played} لعب، ${row.won} فاز، ${row.drawn} تعادل، ${row.lost} خسر، له ${row.gf}، عليه ${row.ga}، فرق ${row.gd}، ${row.points} نقطة`).join(' | ')}` : '';
  }).filter(Boolean).join('\n') || 'لا توجد جداول نتائج مكتملة.'}`);

  sections.push(`أرشيف المواسم: ${data.seasons.length ? data.seasons.map(season => `${clean(season.name, 100)}: ${clean(season.description, 200) || 'بدون وصف'} | ${season.summary.map(item => `${item.tournament} (${formatType[item.format] || item.format}): البطل ${item.champion || 'غير محسوم'}، ${item.matches} مباراة، الجدول ${item.table.map(row => `${row.rank}. ${row.team} ${row.points}ن`).join('، ') || 'غير متوفر'}، الهدافون ${item.scorers.map(scorer => `${scorer.name} ${scorer.goals}`).join('، ') || 'غير متوفر'}`).join(' | ')}`).join('\n') : 'لا توجد مواسم مؤرشفة.'}`);

  sections.push(`الأخبار الرياضية المنشورة (${publicNews.length}):\n${publicNews.map(item => `#${item.id} ${clean(item.title, 180)} | التصنيف: ${clean(item.category, 80)} | الفريق: ${item.teamId ? teamName(item.teamId) : 'عام'} | الملخص: ${clean(item.excerpt, 1500)} | المحتوى: ${clean(item.body, 8000)} | تاريخ النشر: ${item.createdAt.toISOString?.() || String(item.createdAt)}`).join('\n') || 'لا توجد أخبار منشورة.'}`);

  sections.push(`معرض الفرق المنشور: ${publicGallery.map(item => `${teamName(item.teamId)} | ${item.type === 'video' ? 'فيديو' : 'صورة'} | ${clean(item.caption, 250) || 'بدون وصف'}`).join('\\n') || 'لا توجد صور أو فيديوهات منشورة.'}`);
  sections.push(`سجل الانتقالات المكتملة: ${completedTransfers.filter(item => publicTeamIds.has(data.teams.find(team => team.name === item.fromTeamName)?.id || -1) && publicTeamIds.has(data.teams.find(team => team.name === item.toTeamName)?.id || -1)).map(item => `${clean(item.subjectName, 100)} (${item.subjectType === 'coach' ? 'مدرب' : 'لاعب'}): ${clean(item.fromTeamName, 100)} إلى ${clean(item.toTeamName, 100)}، نافذ من ${clean(item.effectiveDate, 30)}`).join('\\n') || 'لا توجد انتقالات مكتملة منشورة.'}`);
  sections.push(`استفتاءات الجماهير المفتوحة: ${data.polls.filter(poll => poll.active).map(poll => `${clean(poll.question, 250)} | ${clean(poll.description, 250)} | الخيارات والأصوات: ${poll.options.map(option => `${clean(option.label, 100)} (${option.votes})`).join('، ')}`).join('\n') || 'لا توجد استفتاءات مفتوحة.'}`);
  sections.push(`الحكام والطاقم المنشور (${data.referees.length}):\n${data.referees.map(referee => `${clean(referee.name, 100)} | الصفة: ${clean(referee.officialStatus, 80)} | رقم الشارة: ${clean(referee.badgeNumber, 50) || 'غير مسجل'} | الفئة العمرية: ${referee.age ?? 'غير مسجلة'} | الدوري/المنافسة: ${clean(referee.leagueName, 120) || 'غير محدد'}`).join('\\n') || 'لا يوجد طاقم منشور.'}`);
  sections.push(`الإعلانات الرياضية النشطة: ${data.announcements.filter(item => item.active).map(item => clean(item.text, 650)).join('\n') || 'لا توجد إعلانات نشطة.'}`);

  // Keep the prompt within a predictable size even when the platform contains a
  // large archive or many long news reports. Truncate each topic independently
  // so that later topics (such as polls and referees) are not dropped entirely.
  const maxSectionLength = 3000;
  return sections.map(section => section.slice(0, maxSectionLength)).join('\n\n');
}
