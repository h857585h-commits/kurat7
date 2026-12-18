import type { PlayerSquad, Snapshot } from './data';

export const affiliationLabels: Record<PlayerSquad['affiliationType'], string> = {
  club: 'نادي شعبي',
  academy: 'أكاديمية',
  selection: 'منتخب المنطقة',
};
export const squadCategoryLabels: Record<PlayerSquad['squadCategory'], string> = {
  first: 'الفريق الأول',
  youth: 'الشباب',
  junior: 'الناشئين',
};

export function playersForSquad(data: Pick<Snapshot, 'players' | 'playerSquads'>, teamId: number) {
  const linkedIds = new Set(data.playerSquads.filter(link => link.teamId === teamId && link.active).map(link => link.playerId));
  return data.players.filter(player => player.teamId === teamId || linkedIds.has(player.id));
}

export function squadsForPlayer(data: Pick<Snapshot, 'playerSquads'>, playerId: number) {
  return data.playerSquads.filter(link => link.playerId === playerId);
}

export function playerIsInSquad(data: Pick<Snapshot, 'players' | 'playerSquads'>, playerId: number, teamId: number) {
  return data.players.some(player => player.id === playerId && player.teamId === teamId) ||
    data.playerSquads.some(link => link.playerId === playerId && link.teamId === teamId && link.active);
}
