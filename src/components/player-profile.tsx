import { Link } from '@tanstack/react-router';
import { ArrowLeft, Check, Download, Goal, History, Link2, Pencil, Plus, ShieldCheck, Shirt, Trash2, Trophy, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useApp } from './context';
import { DigitalPlayerCard } from './player-card';
import { PageHeading, TeamCrest } from './ui';
import { playerRp } from '@/lib/rp';
import { recentPlayerMatches, rpProgress } from '@/lib/player-card';
import { arabicDate, positionLabels } from '@/lib/stats';
import { copyText } from '@/lib/utils';

export function PlayerProfile({ id }: { id: number }) {
  const { data, openExport, openForm, remove, notify } = useApp();
  const [copied, setCopied] = useState(false);
  const player = data.players.find(p => p.id === id);
  const stats = playerRp(data).find(p => p.id === id);
  if (!player || !stats) return null;
  const team = data.teams.find(t => t.id === player.teamId);
  const progress = rpProgress(stats.rp);
  const matches = recentPlayerMatches(data, id);
  const careers = data.careers.filter(c => c.playerId === id);
  const canEdit = data.me?.role === 'super' || data.me?.role === 'team' && data.me.teamId === player.teamId;
  async function copyLink() {
    try { await copyText(window.location.href); setCopied(true); notify('تم نسخ رابط ملف اللاعب'); }
    catch { notify('تعذّر النسخ؛ يمكنك نسخ الرابط من شريط العنوان', true); }
  }
  return <>
    <PageHeading eyebrow="كل مشاركة تكتب حكاية" title="ملف اللاعب"><div className="player-profile-actions">
      <button className="btn btn-primary" onClick={() => openExport({ kind: 'player', id })}><Download size={16} />تصدير بطاقة اللاعب</button>
      <button className="btn btn-secondary" onClick={copyLink}>{copied ? <Check size={16} /> : <Link2 size={16} />}{copied ? 'تم نسخ الرابط' : 'نسخ رابط اللاعب'}</button>
    </div></PageHeading>
    <div className="player-profile-layout">
      <div className="player-card-column"><DigitalPlayerCard player={player} team={team} stats={stats} /><p className="player-card-caption"><ShieldCheck size={15} />أرقام من سجل المباريات، دون تقييمات تقديرية</p></div>
      <div className="player-profile-summary">
        <section className="panel p-6"><div className="player-section-heading"><div><span className="eyebrow mint">{positionLabels[player.position] || 'لاعب'}</span><h1 className="text-2xl mt-2">{player.name}</h1></div>{canEdit && <button className="icon-btn" aria-label="تعديل اللاعب" onClick={() => openForm('player', player)}><Pencil size={16} /></button>}</div>
          <div className="profile-meta">{team ? <Link to="/teams/$id" params={{ id: String(team.id) }}><TeamCrest team={team} size={26} />{team.name}</Link> : <span>لاعب حر</span>}<span><Shirt size={15} />القميص: {player.number || 'غير محدد'}</span>{player.age > 0 && <span>{player.age} سنة</span>}</div>
          <p className="body-copy mt-5">{player.bio || 'لم تُضف نبذة عن اللاعب بعد.'}</p>
        </section>
        <section className="panel player-rank-panel"><div className="player-section-heading"><h2 className="panel-title"><Trophy size={19} className="gold" />سباق نجوم المنار</h2><span className="badge badge-muted">التصنيف العام</span></div>
          <div className="player-rank-numbers"><div><strong>{stats.rp > 0 ? `#${stats.rank}` : '—'}</strong><span>{stats.rp > 0 ? 'الترتيب العام' : 'لم يبدأ التصنيف بعد'}</span></div><div><strong>{stats.rp}</strong><span>نقاط التصنيف</span></div><div><strong>{stats.tier.label}</strong><span>الرتبة الحالية</span></div></div>
          <div className="player-section-heading text-xs"><span>{progress.target === null ? 'وصل إلى الرتبة الذهبية' : `متبقي ${progress.remaining} نقطة للرتبة ${progress.nextLabel}`}</span><span className="muted">{progress.target === null ? 'استمر بالمنافسة' : `${stats.rp} / ${progress.target}`}</span></div>
          <div className="rp-progress" role="progressbar" aria-label="التقدم نحو الرتبة التالية" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.percent)}><span style={{ width: `${progress.percent}%` }} /></div>
          <p className="muted text-xs mt-3">تُحسب النقاط من المباريات المنتهية. لقب نجم المنار لأفضل عشرة لاعبين برصيد موجب.</p>
        </section>
      </div>
    </div>
    <div className="player-history-layout">
      <section className="panel p-6"><h2 className="panel-title mb-5"><Goal size={19} className="mint" />آخر المشاركات والبصمات</h2>
        {matches.length ? matches.map(match => {
          const events = data.events.filter(e => e.matchId === match.id && (e.playerId === id || e.assistId === id)).sort((a, b) => a.minute - b.minute);
          return <Link key={match.id} to="/matches/$id" params={{ id: String(match.id) }} className="player-match-entry"><div className="player-section-heading"><div className="min-w-0"><h3 className="text-sm">{data.teams.find(t => t.id === match.homeId)?.name} × {data.teams.find(t => t.id === match.awayId)?.name}</h3><p className="muted text-xs">{arabicDate(match.date)} · {match.round}</p></div><ArrowLeft size={16} className="mint" /></div>
            <div className="player-match-result"><span>{data.teams.find(t => t.id === match.homeId)?.name}</span><b>{match.homeScore}</b><span>—</span><b>{match.awayScore}</b><span>{data.teams.find(t => t.id === match.awayId)?.name}</span></div>
            <div className="player-event-tags">{events.filter(e => ['goal', 'own-goal', 'yellow', 'red', 'sub'].includes(e.type)).map(e => <span className="badge badge-muted" key={e.id}>{e.assistId === id && e.playerId !== id ? 'صناعة هدف' : e.type === 'goal' ? 'هدف' : e.type === 'yellow' ? 'بطاقة صفراء' : e.type === 'red' ? 'بطاقة حمراء' : e.type === 'own-goal' ? 'هدف عكسي' : 'تبديل'} · {e.minute}′</span>)}{match.motmPlayerId === id && <span className="badge badge-gold">رجل المباراة الرسمي</span>}{!events.length && <span className="muted text-xs">مشاركة مسجلة في التشكيلة</span>}</div>
          </Link>;
        }) : <div className="player-empty"><UserRound size={32} /><p>لا توجد مشاركة مسجلة في مباراة منتهية حتى الآن.</p></div>}
      </section>
      <section className="panel p-6"><div className="player-section-heading mb-5"><h2 className="panel-title"><History size={19} className="gold" />محطات المسيرة</h2>{canEdit && <button className="icon-btn" aria-label="إضافة فريق سابق" onClick={() => openForm('career', { playerId: id })}><Plus size={16} /></button>}</div>
        <div className="player-career"><TeamCrest team={team} size={40} /><div><h3>{team?.name || 'لاعب حر'}</h3><span className="mint text-xs">الفريق الحالي</span></div></div>
        {careers.map(c => <div className="player-career" key={c.id}><Shirt size={24} className="muted" /><div className="flex-1"><h3>{c.teamName}</h3><p className="muted text-xs">{c.fromYear} – {c.toYear || 'الآن'}</p></div>{canEdit && <button className="icon-btn" aria-label="حذف المحطة" onClick={() => remove('career.delete', c.id, 'هل تريد حذف هذه المحطة من مسيرة اللاعب؟')}><Trash2 size={14} /></button>}</div>)}
        {!careers.length && <p className="muted text-xs mt-4">لم تُسجل فرق سابقة لهذا اللاعب.</p>}
      </section>
    </div>
  </>;
}
