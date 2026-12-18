import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { playerIsInSquad, playersForSquad, squadsForPlayer } from '@/lib/player-squads';

type Player = Snapshot['players'][number];
type PlayerSquad = Snapshot['playerSquads'][number];
const player = (id: number, teamId: number | null): Player => ({ id, teamId, name: `Player ${id}`, position: 'MID', number: id } as Player);
const link = (overrides: Partial<PlayerSquad> = {}): PlayerSquad => ({ id: 1, playerId: 1, teamId: 2, affiliationType: 'selection', squadCategory: 'youth', season: '2026', active: true, createdBy: 1, ...overrides } as PlayerSquad);
const data = { players: [player(1, 1), player(2, 2)], playerSquads: [link()] };

describe('multiple player squad affiliations', () => {
  it('adds a linked player to the additional squad without changing the primary squad', () => {
    expect(playersForSquad(data, 2).map(item => item.id)).toEqual([1, 2]);
    expect(playersForSquad(data, 1).map(item => item.id)).toEqual([1]);
    expect(playerIsInSquad(data, 1, 2)).toBe(true);
    expect(playerIsInSquad(data, 1, 3)).toBe(false);
  });

  it('ignores inactive affiliations in team rosters and validation', () => {
    const inactive = { ...data, playerSquads: [link({ active: false })] };
    expect(playersForSquad(inactive, 2).map(item => item.id)).toEqual([2]);
    expect(playerIsInSquad(inactive, 1, 2)).toBe(false);
  });

  it('returns affiliation history including inactive records', () => {
    const history = [link(), link({ id: 2, season: '2025', active: false })];
    expect(squadsForPlayer({ playerSquads: history }, 1)).toHaveLength(2);
    expect(squadsForPlayer({ playerSquads: history }, 2)).toHaveLength(0);
  });
});
