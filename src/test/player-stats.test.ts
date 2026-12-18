import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { playerStats } from '@/lib/stats';

type Player = Snapshot['players'][number];
type Match = Snapshot['matches'][number];
type Event = Snapshot['events'][number];
type PlayerSquad = Snapshot['playerSquads'][number];
const player = { id: 1, teamId: 1, name: 'Player', position: 'MID', number: 10 } as Player;
const match = { id: 3, homeId: 2, awayId: 3, status: 'finished', homeScore: 2, awayScore: 1 } as Match;
const event = { id: 1, matchId: 3, teamId: 2, playerId: 1, assistId: null, recordedName: '', type: 'goal', minute: 20 } as Event;
const affiliation = (active: boolean): PlayerSquad => ({ id: 1, playerId: 1, teamId: 2, affiliationType: 'selection', squadCategory: 'youth', season: '2026', active, createdBy: 1 } as PlayerSquad);
const calculate = (link: PlayerSquad) => playerStats({ players: [player], playerSquads: [link], events: [event], matches: [match], lineups: [] })[0];

describe('player stats across squad affiliations', () => {
  it('counts a linked selection event as the player appearance and goal', () => {
    const stats = calculate(affiliation(true));
    expect(stats.goals).toBe(1);
    expect(stats.played).toBe(1);
  });

  it('does not assign events from an inactive affiliation', () => {
    const stats = calculate(affiliation(false));
    expect(stats.goals).toBe(0);
    expect(stats.played).toBe(0);
  });
});
