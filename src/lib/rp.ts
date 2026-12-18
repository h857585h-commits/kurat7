import type { Snapshot } from './data';
import { playerStats, type PlayerStats } from './stats';

// League-approved RP values
export const RP = {
  appearance: 5,
  goal: 10,
  defenderGoal: 15,
  assist: 7,
  motm: 15,
  cleanSheet: 10,
  win: 5,
  yellow: -3,
  red: -8,
  ownGoal: -5,
} as const;

export type RpTier = { id: 'bronze' | 'silver' | 'gold'; label: string };
export type PlayerRp = PlayerStats & {
  rp: number;
  wins: number;
  motm: number;
  ownGoals: number;
  tier: RpTier;
  star: boolean;
  rank: number;
};

export function rpTier(points: number): RpTier {
  if (points > 150) return { id: 'gold', label: 'ذهبي' };
  if (points > 50) return { id: 'silver', label: 'فضي' };
  return { id: 'bronze', label: 'برونزي' };
}

export function playerRp(
  data: Pick<Snapshot, 'players' | 'playerSquads' | 'events' | 'matches' | 'lineups'>,
  tournamentId?: number
): PlayerRp[] {
  const matches = data.matches.filter(m => m.status === 'finished' && (!tournamentId || m.tournamentId === tournamentId));
  const byId = new Map(matches.map(m => [m.id, m]));

  const rows = playerStats(data, tournamentId)
    .map(p => {
      const pName = p.name.trim();
      const teamIds = new Set([p.teamId, ...data.playerSquads.filter(link => link.playerId === p.id && link.active).map(link => link.teamId)].filter((id): id is number => id !== null));
      const isMyEvent = (e: (typeof data.events)[number]) =>
        teamIds.has(e.teamId) && (e.playerId === p.id || (!e.playerId && e.recordedName?.trim() === pName)) && byId.has(e.matchId);
      const mine = data.events.filter(isMyEvent);
      const appeared = new Set(mine.map(e => e.matchId));
      const teamsInMatch = new Map<number, Set<number>>();
      mine.forEach(event => {
        const teams = teamsInMatch.get(event.matchId) ?? new Set<number>();
        teams.add(event.teamId);
        teamsInMatch.set(event.matchId, teams);
      });
      data.lineups.forEach(lineup => {
        if (byId.has(lineup.matchId) && lineup.positions.some(pos => pos.playerId === p.id)) {
          appeared.add(lineup.matchId);
          const teams = teamsInMatch.get(lineup.matchId) ?? new Set<number>();
          teams.add(lineup.teamId);
          teamsInMatch.set(lineup.matchId, teams);
        }
      });
      const wins = [...appeared].filter(id => {
        const match = byId.get(id)!;
        return [...(teamsInMatch.get(id) || [])].some(teamId =>
          (teamId === match.homeId && match.homeScore > match.awayScore) ||
          (teamId === match.awayId && match.awayScore > match.homeScore)
        );
      }).length;

      const motm = matches.filter(m => m.motmPlayerId === p.id).length;
      const ownGoals = mine.filter(e => e.type === 'own-goal').length;
      const goalValue = ['GK', 'DEF'].includes(p.position) ? RP.defenderGoal : RP.goal;

      const rp =
        appeared.size * RP.appearance +
        p.goals * goalValue +
        p.assists * RP.assist +
        motm * RP.motm +
        p.cleanSheets * RP.cleanSheet +
        wins * RP.win +
        p.yellow * RP.yellow +
        p.red * RP.red +
        ownGoals * RP.ownGoal;

      return {
        ...p,
        played: appeared.size,
        rp,
        wins,
        motm,
        ownGoals,
        tier: rpTier(rp),
        star: false,
        rank: 0,
      };
    })
    .sort((a, b) => b.rp - a.rp || b.goals - a.goals || a.id - b.id);

  rows.forEach((r, i) => {
    r.rank = i + 1;
    r.star = i < 10 && r.rp > 0;
  });

  return rows;
}
