import { Star, UserRound } from 'lucide-react';
import type { Player, Team } from '@/lib/data';
import type { PlayerRp } from '@/lib/rp';
import { positionLabels } from '@/lib/stats';
import { TeamCrest } from './ui';

export function DigitalPlayerCard({ player, team, stats, large = false }: { player: Player; team?: Team; stats: PlayerRp; large?: boolean }) {
  const cleanEligible = ['GK', 'DEF'].includes(player.position);
  const metrics = [
    [stats.goals, 'أهداف'], [stats.assists, 'صناعة'], [stats.played, 'مشاركات'],
    [stats.motm, 'رجل المباراة'], [cleanEligible ? stats.cleanSheets : '—', 'شباك نظيفة'], [`${stats.yellow} / ${stats.red}`, 'صفراء / حمراء'],
  ];
  return <article className={`digital-player-card tier-${stats.tier.id}${large ? ' card-large' : ''}`} aria-label={`البطاقة الرقمية للاعب ${player.name}`}>
    <div className="card-topline"><span>بطاقة المنار</span><span>{stats.tier.label}</span></div>
    <div className="card-identity"><div className="card-rating"><strong dir="ltr">{stats.rp}</strong><span>نقاط التصنيف</span><b>{positionLabels[player.position] || 'مركز غير محدد'}</b></div>
      <div className="card-portrait">{player.photo ? <img src={player.photo} alt={player.name} width={280} height={320} fetchPriority="high" /> : <><UserRound aria-hidden="true" /><span>صورة اللاعب غير مضافة</span></>}</div>
      <div className="card-team"><TeamCrest team={team} size={large ? 86 : 54} /><span>{player.number || '—'}</span></div>
    </div>
    <div className="card-player-name"><h2>{player.name}</h2><p>{team?.name || 'لاعب حر'}</p>{stats.star && <span className="card-star"><Star size={large ? 24 : 14} />نجم المنار</span>}</div>
    <div className="card-metrics">{metrics.map(([value, label]) => <div key={label}><strong dir="ltr">{value}</strong><span>{label}</span></div>)}</div>
    <div className="card-footnote">المباريات المنتهية فقط · اختيار الرابطة الرسمي</div>
  </article>;
}
