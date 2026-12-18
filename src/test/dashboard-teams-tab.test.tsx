import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@/lib/data';

const { mockContext } = vi.hoisted(() => ({ mockContext: { data: {} as Snapshot } }));
vi.mock('@/components/context', () => ({ useApp: () => ({ data: mockContext.data, act: vi.fn(async () => null), openForm: vi.fn(), openLogin: vi.fn(), remove: vi.fn(), notify: vi.fn(), openExport: vi.fn() }) }));
vi.mock('@/lib/next-shims/link', () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));

import { DashboardView } from '@/components/dashboard';

const snapshot = (teams: Snapshot['teams'] = []): Snapshot => ({
  teams, players: [], playerSquads: [], tournaments: [], matches: [], events: [], lineups: [], news: [], gallery: [], comments: [],
  polls: [], pollVotes: [], motmVotes: [], referees: [], careers: [], users: [], invites: [], seasons: [], social: {}, labels: {}, moderation: {}, privacy: {},
  posts: [], interactions: [], stories: [], highlights: [], notes: [], follows: [], requests: [], conversations: [], members: [], messages: [], reads: [], notifications: [], announcements: [],
  profiles: [], followersOf: {}, followingOf: [], myConversationIds: [], streaks: {}, unreadConversations: {}, friendIds: [], pending: { posts: [], stories: [], comments: [] },
  branding: {}, pins: [], typing: [], ownerExists: true, me: { id: 7, role: 'super', name: 'مدير', teamId: null } as Snapshot['me'], dbError: null,
} as unknown as Snapshot);

describe('developer dashboard teams tab', () => {
  beforeEach(() => { mockContext.data = snapshot([{ id: 2, name: 'فريق الاختبار', shortName: 'الاختبار', neighborhood: 'المنار', founded: 2020, stadium: 'الملعب', manager: 'مسؤول', color: '#78dfab', awayColor: '#ffffff', emblem: 'shield', bio: '', achievements: null, logo: '', approved: true, views: 0 } as unknown as Snapshot['teams'][number]]); });

  it('opens the teams panel and renders team rows when its tab is selected', () => {
    render(<DashboardView />);
    fireEvent.click(screen.getByRole('button', { name: 'الفرق' }));
    expect(screen.getByText('فرق المنار')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'فريق جديد' })).toBeInTheDocument();
    expect(screen.getAllByText('فريق الاختبار').length).toBeGreaterThan(0);
  });
});
