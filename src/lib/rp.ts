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
  data: Pick<Snapshot, 'players' | 'events' | 'matches' | 'lineups'>,
  tournamentId?: number
): PlayerRp[] {
  const matches = data.matches.filter(m => m.status === 'finished' && (!tournamentId || m.tournamentId === tournamentId));
  const byId = new Map(matches.map(m => [m.id, m]));

  const rows = playerStats(data, tournamentId)
    .map(p => {
      const pName = p.name.trim();
      const isMyEvent = (e: (typeof data.events)[number]) =>
        (e.playerId === p.id || (!e.playerId && e.teamId === p.teamId && e.recordedName?.trim() === pName)) &&
        byId.has(e.matchId);

      const mine = data.events.filter(isMyEvent);
      const appeared = new Set(mine.map(e => e.matchId));

      data.lineups.forEach(l => {
        if (l.teamId === p.teamId && byId.has(l.matchId) && l.positions.some(pos => pos.playerId === p.id)) {
          appeared.add(l.matchId);
        }
      });

      const wins = [...appeared].filter(id => {
        const m = byId.get(id)!;
        const gf = m.homeId === p.teamId ? m.homeScore : m.awayScore;
        const ga = m.homeId === p.teamId ? m.awayScore : m.homeScore;
        return (m.homeId === p.teamId || m.awayId === p.teamId) && gf > ga;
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
