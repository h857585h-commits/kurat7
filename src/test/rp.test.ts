import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { playerRp, rpTier } from '@/lib/rp';

type TestPlayer = Snapshot['players'][number];
type TestMatch = Snapshot['matches'][number];
type TestEvent = Snapshot['events'][number];
type TestLineup = Snapshot['lineups'][number];

const match = (overrides: Partial<TestMatch> = {}): TestMatch => ({
  id: 1,
  homeId: 1,
  awayId: 2,
  status: 'finished',
  homeScore: 2,
  awayScore: 0,
  tournamentId: 1,
  motmPlayerId: null,
  ...overrides,
} as TestMatch);

const player = (overrides: Partial<TestPlayer> = {}): TestPlayer => ({
  id: 1,
  teamId: 1,
  name: 'أ',
  position: 'MID',
  number: 9,
  ...overrides,
} as TestPlayer);

const event = (overrides: Partial<TestEvent> = {}): TestEvent => ({
  id: 1,
  matchId: 1,
  teamId: 1,
  playerId: 1,
  recordedName: '',
  assistId: null,
  type: 'goal',
  minute: 1,
  ...overrides,
} as TestEvent);

const lineup = (overrides: Partial<TestLineup> = {}): TestLineup => ({
  id: 1,
  matchId: 1,
  teamId: 1,
  formation: '4-3-3',
  published: true,
  positions: [{ playerId: 1, x: 50, y: 50 }],
  ...overrides,
} as TestLineup);

const run = (
  data: Partial<Pick<Snapshot, 'players' | 'events' | 'matches' | 'lineups'>>,
) => playerRp({ players: [], playerSquads: [], events: [], matches: [], lineups: [], ...data });

describe('RP', () => {
  it('appearance + goal + win', () => {
    expect(run({ players: [player()], matches: [match()], events: [event()] })[0].rp).toBe(5 + 10 + 5);
  });

  it('defender goal is 15 and gets clean sheet', () => {
    const result = run({
      players: [player({ position: 'DEF' })],
      matches: [match()],
      events: [event()],
      lineups: [lineup()],
    });
    expect(result[0].rp).toBe(5 + 15 + 10 + 5);
  });

  it('assist, motm, cards, own goal', () => {
    const result = run({
      players: [player(), player({ id: 2 })],
      matches: [match({ homeScore: 0, awayScore: 1, motmPlayerId: 1 })],
      events: [
        event({ playerId: 2, assistId: 1 }),
        event({ id: 2, type: 'yellow' }),
        event({ id: 3, type: 'red' }),
        event({ id: 4, type: 'own-goal' }),
      ],
    });
    expect(result.find((item) => item.id === 1)?.rp).toBe(5 + 7 + 15 - 3 - 8 - 5);
  });

  it('unfinished matches give nothing', () => {
    const result = run({
      players: [player()],
      matches: [match({ status: 'scheduled' })],
      events: [event()],
    });
    expect(result[0].rp).toBe(0);
  });

  it('tiers', () => {
    expect(rpTier(50).id).toBe('bronze');
    expect(rpTier(51).id).toBe('silver');
    expect(rpTier(151).id).toBe('gold');
  });
});
