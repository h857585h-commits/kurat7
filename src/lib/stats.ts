import type { Snapshot, Match, Team, Player } from './data';
import { scheduleDate, scheduleTime } from './match-schedule';

export type TeamStats = {
  teamId: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: string[];
};

export function calculateTable(matches: Match[], teams: Team[], tournamentId?: number, group?: string): TeamStats[] {
  const selected = matches.filter(
    m => m.status === 'finished' && (!tournamentId || m.tournamentId === tournamentId) && (!group || m.group === group)
  );
  return teams
    .map(t => {
      const played = selected.filter(m => m.homeId === t.id || m.awayId === t.id);
      const row: TeamStats = {
        teamId: t.id,
        played: played.length,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        form: [],
      };
            played.forEach(m => {
        // فحص حالة القرار الإداري بخسارة الفريقين المشتركة 0-3 (انسحاب)
        const isDoubleForfeit = m.report && (m.report.includes('خسارة الفريقين') || m.report.includes('اعتبار الفريقين خاسرين'));
        if (isDoubleForfeit) {
          row.ga += 3;
          row.lost++;
          row.form.push('L');
          return;
        }

        const gf = m.homeId === t.id ? m.homeScore : m.awayScore;
        const ga = m.homeId === t.id ? m.awayScore : m.homeScore;
        row.gf += gf;
        row.ga += ga;
        if (gf > ga) row.won++;
        else if (gf < ga) row.lost++;
        else row.drawn++;
        row.form.push(gf > ga ? 'W' : gf < ga ? 'L' : 'D');
      });

      row.form = row.form.slice(-5);
      row.gd = row.gf - row.ga;
      row.points = row.won * 3 + row.drawn;
      return row;
    })
    .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.teamId - b.teamId);
}

export type PlayerStats = Player & {
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  played: number;
  cleanSheets: number;
};

export function playerStats(
  data: Pick<Snapshot, 'players' | 'playerSquads' | 'events' | 'matches' | 'lineups'>,
  tournamentId?: number
): PlayerStats[] {
  const matches = data.matches.filter(m => m.status === 'finished' && (!tournamentId || m.tournamentId === tournamentId));
  const ids = new Set(matches.map(m => m.id));

  return data.players.map(p => {
    const pName = p.name.trim();
    const teamIds = new Set([p.teamId, ...data.playerSquads.filter(link => link.playerId === p.id && link.active).map(link => link.teamId)].filter((id): id is number => id !== null));
    const isMyEvent = (e: (typeof data.events)[number]) =>
      (teamIds.has(e.teamId) && (e.playerId === p.id || (!e.playerId && e.recordedName?.trim() === pName))) && ids.has(e.matchId);
    const events = data.events.filter(isMyEvent);
    const appearances = data.lineups.filter(l => ids.has(l.matchId) && l.positions.some(pos => pos.playerId === p.id));
    const eventAppearances = new Set(events.map(e => e.matchId));
    appearances.forEach(l => eventAppearances.add(l.matchId));

    const cleanSheets = appearances.filter(lineup => {
      const match = matches.find(item => item.id === lineup.matchId);
      if (!match || !['GK', 'DEF'].includes(p.position)) return false;
      return lineup.teamId === match.homeId ? match.awayScore === 0 : lineup.teamId === match.awayId && match.homeScore === 0;
    }).length;

    return {
      ...p,
      goals: events.filter(e => e.type === 'goal').length,
      assists: data.events.filter(e => (e.assistId === p.id && teamIds.has(e.teamId) || (!e.assistId && teamIds.has(e.teamId) && e.recordedName?.trim() === pName)) && ids.has(e.matchId)).length,
      yellow: events.filter(e => e.type === 'yellow').length,
      red: events.filter(e => e.type === 'red').length,
      played: eventAppearances.size,
      cleanSheets,
    };
  });
}

export const positionLabels: Record<string, string> = { GK: 'حارس مرمى', DEF: 'مدافع', MID: 'وسط', FW: 'مهاجم' };
export const statusLabels: Record<string, string> = {
  scheduled: 'لم تبدأ',
  live: 'مباشر الآن',
  finished: 'انتهت',
  active: 'جارية',
  upcoming: 'قادمة',
};

export function arabicDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }
) {
  try {
    const valid = scheduleDate(date);
    return valid ? new Date(`${valid}T12:00:00`).toLocaleDateString('ar-IQ-u-nu-latn', options) : 'تاريخ غير محدد';
  } catch {
    return 'تاريخ غير محدد';
  }
}

export function arabicTime(time: string) {
  try {
    const valid = scheduleTime(time);
    if (!valid) return 'وقت غير محدد';
    const [h = 0, m = 0] = valid.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'م' : 'ص'}`;
  } catch {
    return 'وقت غير محدد';
  }
}

export function getTeam(data: Pick<Snapshot, 'teams'>, id: number) {
  return data.teams.find(t => t.id === id);
}

export function getPlayer(data: Pick<Snapshot, 'players'>, id?: number | null) {
  return data.players.find(p => p.id === id);
}
