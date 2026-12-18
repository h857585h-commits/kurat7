import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@/lib/data';

const { mockData } = vi.hoisted(() => ({ mockData: {} as Snapshot }));
vi.mock('@/components/context', () => ({ useApp: () => ({ data: mockData }) }));
vi.mock('@/lib/quiz-ai.functions', () => ({ askQuizAssistant: vi.fn() }));

import { QuizView } from '@/components/quiz';

mockData.teams = [];
mockData.players = [];
mockData.matches = [];
mockData.events = [];
mockData.lineups = [];
mockData.playerSquads = [];
mockData.tournaments = [];
mockData.careers = [];
mockData.seasons = [];

describe('quiz section tabs', () => {
  it('switches between quiz and assistant without mixing their panels', () => {
    const { container } = render(<QuizView />);
    const quizPanel = container.querySelector('#quiz-panel')!;
    const assistantPanel = container.querySelector('#assistant-panel')!;
    expect(quizPanel).toBeVisible();
    expect(assistantPanel).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'محادثة المساعد' }));
    expect(assistantPanel).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'رسالة لمساعد المسابقة' })).toBeVisible();
    expect(quizPanel).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'المسابقة' }));
    expect(quizPanel).toBeVisible();
  });
});
