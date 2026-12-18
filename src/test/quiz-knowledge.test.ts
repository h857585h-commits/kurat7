import { describe, expect, it } from 'vitest';
import type { Snapshot } from '@/lib/data';
import { buildQuizKnowledge } from '@/lib/quiz-knowledge';

const knowledge = {
  teams: [{ id: 1, name: 'المنار', shortName: 'MN', neighborhood: 'المنار', founded: 1998, stadium: 'ملعب المنار', manager: 'الإدارة', bio: 'فريق الحي', achievements: ['بطل الدوري'], approved: true }, { id: 2, name: 'النصر', shortName: 'N', neighborhood: 'النصر', founded: 2000, stadium: 'ملعب النصر', manager: 'الإدارة', bio: '', achievements: [], approved: true }],
  players: [{ id: 7, teamId: 1, name: 'حيدر', age: 19, position: 'FW', number: 9, bio: 'مهاجم' }],
  playerSquads: [{ id: 1, playerId: 7, teamId: 1, affiliationType: 'selection', squadCategory: 'youth', season: '2026', active: true }],
  careers: [{ id: 1, playerId: 7, teamName: 'نادي سابق', fromYear: 2022, toYear: null }],
  tournaments: [{ id: 3, name: 'كأس الأحياء', format: 'cup', season: '2026', seasonLabel: '', teamIds: [1], status: 'active', startDate: '2026-01-01', description: 'بطولة اختبار' }],
  matches: [{ id: 10, homeId: 1, awayId: 2, tournamentId: 3, homeScore: 2, awayScore: 0, status: 'finished', date: '2026-04-01', time: '19:00', stadium: 'الملعب الرئيسي', round: 'النهائي', stage: 'final', group: '', minute: 90, penaltyHome: null, penaltyAway: null, referee: 'الحكم', refereeNames: ['حكم مساعد'], supervisor: 'مشرف', motmPlayerId: 7, report: 'تقرير المباراة' }],
  events: [{ id: 1, matchId: 10, teamId: 1, playerId: 7, assistId: null, recordedName: 'حيدر', type: 'goal', minute: 30 }],
  lineups: [{ id: 1, matchId: 10, teamId: 1, formation: '4-3-3', published: true, positions: [{ playerId: 7, x: 20, y: 30 }] }],
  news: [{ id: 1, title: 'خبر رياضي', category: 'الفرق', teamId: 1, excerpt: 'ملخص الخبر', body: 'تفاصيل الخبر', createdAt: new Date('2026-04-01') }],
  gallery: [{ id: 1, teamId: 1, type: 'image', url: '/media/test.jpg', caption: 'لقطة النهائي' }],
  polls: [{ id: 1, question: 'من نجم الجولة؟', description: '', active: true, options: [{ id: 1, label: 'حيدر', votes: 4 }] }],
  seasons: [{ id: 1, name: 'موسم 2025', description: 'أرشيف', summary: [{ tournament: 'الدوري', format: 'league', champion: 'المنار', table: [{ rank: 1, team: 'المنار', played: 5, points: 13, gd: 6 }], scorers: [{ name: 'حيدر', goals: 4 }], matches: 5 }] }],
  announcements: [{ id: 1, text: 'موعد نهائي البطولة', active: true }],
  referees: [{ id: 1, name: 'حكم المنار', officialStatus: 'official', badgeNumber: 'R-1', age: 40, leagueName: 'الدوري' }],
} as unknown as Snapshot;

describe('comprehensive quiz knowledge facts', () => {
  it('includes public team, player, match, tournament, archive, news, and poll details', () => {
    const facts = buildQuizKnowledge(knowledge, [{ subjectName: 'حيدر', subjectType: 'player', fromTeamName: 'النصر', toTeamName: 'المنار', effectiveDate: '2026-01-01' }]);
    expect(facts.length).toBeLessThanOrEqual(14 * 3000 + 26);
    for (const detail of ['ملعب المنار', 'إنجازات: بطل الدوري', 'الارتباطات النشطة', 'الشباب', 'تمريرات حاسمة', 'كأس الأحياء', 'تقرير المباراة', 'التشكيلات المنشورة', 'بطل المنار', 'تفاصيل الخبر', 'لقطة النهائي', 'حيدر (لاعب): النصر إلى المنار', 'من نجم الجولة؟', 'موعد نهائي البطولة', 'حكم المنار']) {
      expect(facts).toContain(detail);
    }
  });
});
