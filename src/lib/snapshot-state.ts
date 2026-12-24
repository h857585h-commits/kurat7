import type { Snapshot } from './data';

export const SNAPSHOT_CONNECTION_ERROR = 'تعذّر الاتصال بقاعدة البيانات. نعيد المحاولة تلقائياً.';

/** An unavailable snapshot must never be mistaken for a successfully empty database. */
export const emptySnapshot = (dbError: string = SNAPSHOT_CONNECTION_ERROR): Snapshot => ({
  teams: [], players: [], playerSquads: [], tournaments: [], matches: [], events: [], lineups: [], news: [], gallery: [], comments: [],
  polls: [], pollVotes: [], motmVotes: [], referees: [], careers: [], users: [], invites: [], seasons: [],
  social: {}, labels: {}, moderation: { posts: false, stories: false, comments: true }, privacy: { followerLists: 'logged' },
  posts: [], interactions: [], stories: [], highlights: [], notes: [], follows: [], requests: [],
  conversations: [], members: [], messages: [], reads: [], notifications: [], announcements: [],
  profiles: [], followersOf: {}, followingOf: [], myConversationIds: [], streaks: {}, unreadConversations: {}, friendIds: [], myProfile: null,
  branding: {}, pins: [], typing: [],
  pending: { posts: [], stories: [], comments: [] }, ownerExists: false, me: null, dbError, fromCache: false,
} as unknown as Snapshot);

export function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<Snapshot>;
  return Array.isArray(snapshot.teams) && Array.isArray(snapshot.posts);
}

export function isSnapshotForAccount(value: unknown, authKey: string): value is Snapshot {
  return isSnapshot(value) && (authKey !== 'anon' || !value.me);
}

export function lastGoodSnapshot(value: unknown, authKey: string): Snapshot | null {
  return isSnapshotForAccount(value, authKey) && (!value.dbError || value.fromCache === true) ? value : null;
}
