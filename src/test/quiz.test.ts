import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { buildQuiz } from '@/lib/quiz';

const emptyData = { teams: [], players: [], matches: [], events: [], lineups: [], playerSquads: [], tournaments: [], careers: [], seasons: [], news: [], referees: [] } as unknown as Pick<Snapshot, 'teams' | 'players' | 'matches' | 'events' | 'lineups' | 'playerSquads' | 'tournaments' | 'careers' | 'seasons' | 'news' | 'referees'>;

describe('dynamic football quiz', () => {
  it('creates match questions from current finished results', () => {
    const data = {
      ...emptyData,
      teams: [{ id: 1, name: 'المنار', approved: true }, { id: 2, name: 'النصر', approved: true }],
      matches: [{ id: 10, homeId: 1, awayId: 2, homeScore: 3, awayScore: 1, status: 'finished' }],
    } as typeof emptyData;
    const questions = buildQuiz(data);
    const question = questions.find(item => item.id === 'match-10');
    expect(question?.answer).toBe('3 - 1');
    expect(question?.prompt).toContain('المنار');
    expect(question?.options).toContain('3 - 1');
  });

  it('uses general football questions until platform results exist', () => {
    const questions = buildQuiz(emptyData);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every(question => question.category === 'معلومات كروية')).toBe(true);
  });
});
