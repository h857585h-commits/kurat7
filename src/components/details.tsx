'use client';
import { useEffect, useState } from 'react';
import Link from '@/lib/next-shims/link';
import { 
  MapPin, CalendarDays, Trophy, Pencil, Plus, Download, UserRound, Shirt, 
  ArrowLeft, Clock3, Flag, Goal, RectangleVertical, ArrowLeftRight, Trash2, 
  Share2, Users, History, Info, ListOrdered, Newspaper, Star, Sparkles, Shield, Award, RotateCcw, UploadCloud, X, Scale 
} from 'lucide-react';
import { useApp } from './context';
import { PageHeading, TeamCrest, EmptyState, Modal, FullLink } from './ui';
import { MatchRow, MatchStatus, NewsCard, StandingsTable } from './cards';
import { Comments, ViewCounter } from './engagement';
import { LineupBuilder } from './lineup';
import { PlayerProfile } from './player-profile';
import { calculateTable, positionLabels, arabicDate, arabicTime } from '@/lib/stats';
import { playersForSquad } from '@/lib/player-squads';
import { MatchClock } from './times';

function PlayerAvatar({ name, photo, className = '' }: { name: string; photo?: string; className?: string }) {
  return (
    <div className={`player-avatar ${className}`}>
      {photo ? <img src={photo} alt={name} /> : <span>{name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span>}
    </div>
  );
}

/* ── نافذة وبطاقة الحكم الرسمية ── */
export function RefereeCardModal({ refereeId, onClose }: { refereeId: number; onClose: () => void }) {
  const { data } = useApp();
  const ref = data.referees?.find(r => r.id === refereeId);
  if (!ref) return null;

  // استخراج جميع المباريات التي كُلف بها
  const assignedMatches = data.matches.filter(m =>
    m.refereeId === ref.id || m.referee === ref.name || (Array.isArray(m.refereeNames) && m.refereeNames.includes(ref.name))
  );

  // إحصائيات الكروت في مبارياته
  const matchIds = new Set(assignedMatches.map(m => m.id));
  const eventsInRefMatches = (data.events || []).filter(e => matchIds.has(e.matchId));
  const yellowCards = eventsInRefMatches.filter(e => e.type === 'yellow').length;
  const redCards = eventsInRefMatches.filter(e => e.type === 'red').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div className="panel max-w-md w-full p-6 space-y-5 border border-slate-700/60 shadow-2xl animate-in fade-in zoom-in-95" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-mint font-bold text-sm">
            <Flag size={16} />
            <span>بطاقة الحكم المعتمد</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800/50">
            <X size={18} />
          </button>
        </div>

        {/* رأس البطاقة: الصورة والاسم والشارة */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-800 border-2 border-mint/40 shrink-0 shadow-lg">
            <img src={ref.photo || '/placeholder.svg'} alt={ref.name} className="w-full h-full object-cover" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">{ref.name}</h3>
            <p className="text-xs text-mint font-medium mt-0.5">
              {ref.officialStatus === 'official' ? 'حكم ساحة معتمد' : ref.officialStatus === 'assistant' ? 'حكم مساعد (راية)' : ref.officialStatus === 'var' ? 'حكم تقنية الفيديو (VAR)' : 'طاقم تحكيم'}
            </p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] bg-slate-800 text-gold border border-gold/20 font-mono">
              الشارة: {ref.badgeNumber || 'REF-OFFICIAL'}
            </span>
          </div>
        </div>

        {/* شبكة الإحصائيات التحكيمية */}
        <div className="grid grid-cols-3 gap-2 text-center pt-2">
          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <span className="block text-xl font-black text-white font-mono">{assignedMatches.length}</span>
            <span className="text-[10px] text-slate-400">مباراة مدارة</span>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/20">
            <span className="block text-xl font-black text-amber-400 font-mono">{yellowCards}</span>
            <span className="text-[10px] text-amber-300">بطاقة صفراء</span>
          </div>
          <div className="p-2.5 rounded-lg bg-red-950/30 border border-red-500/20">
            <span className="block text-xl font-black text-red-400 font-mono">{redCards}</span>
            <span className="text-[10px] text-red-300">بطاقة حمراء</span>
          </div>
        </div>

        {/* سجل المباريات الأخيرة المكلف بها */}
        <div>
          <h4 className="text-xs font-bold text-slate-300 mb-2.5 flex items-center justify-between">
            <span>المباريات المكلّف بها ({assignedMatches.length})</span>
            <span className="text-[10px] text-slate-500 font-normal">{ref.leagueName || 'دوري كرة المنار'}</span>
          </h4>
          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            {assignedMatches.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-4">لم يتم تسجيل مباريات لهذا الحكم بعد.</p>
            ) : (
              assignedMatches.map(m => {
                const home = data.teams.find(t => t.id === m.homeId)?.name || 'فريق';
                const away = data.teams.find(t => t.id === m.awayId)?.name || 'فريق';
                return (
                  <Link
                    key={m.id}
                    href={`/matches/${m.id}`}
                    onClick={onClose}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 text-xs transition"
                  >
                    <span className="font-semibold text-slate-200">{home} × {away}</span>
                    <span className="font-mono text-mint font-bold">
                      {m.status === 'scheduled' ? m.time : `${m.homeScore} - ${m.awayScore}`}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TeamDetail({ id }: { id: number }) {
  const { data, openForm, openExport, remove } = useApp();
  const team = data.teams.find(t => t.id === id)!;
  const [tab, setTab] = useState('players');
  const [position, setPosition] = useState('all');
  const [photo, setPhoto] = useState<{ url: string; caption: string } | null>(null);
  const canEdit = data.me?.role === 'super' || (data.me?.role === 'team' && data.me.teamId === id);
  const stats = calculateTable(data.matches, [team])[0];
  const squadPlayers = playersForSquad(data, id);
  const roster = squadPlayers.filter(p => position === 'all' || p.position === position);
  const matches = data.matches.filter(m => m.homeId === id || m.awayId === id).sort((a, b) => b.date.localeCompare(a.date));
  const gallery = data.gallery.filter(g => g.teamId === id);
  const articles = data.news.filter(n => n.teamId === id);
  const nextMatch = matches.find(m => m.status === 'scheduled');

  return (
    <>
      <div className="team-hero panel p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-right">
          <TeamCrest team={team} size={100} />
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              <h1 className="text-3xl font-black text-slate-100">{team.name}</h1>
              <span className="badge badge-mint">{team.neighborhood}</span>
              {team.founded && <span className="badge badge-muted">تأسس {team.founded}</span>}
            </div>
            <p className="text-sm text-slate-400 max-w-xl">{team.bio || `فريق ${team.name} من فرق ناحية المنار الشعبية العريقة.`}</p>
            <div className="flex items-center justify-center sm:justify-start gap-4 text-xs text-slate-400 pt-1">
              <span>المدرب: <strong className="text-slate-200">{team.manager || 'لم يُحدد'}</strong></span>
              <span>الملعب: <strong className="text-slate-200">{team.stadium || 'ملعب المنار'}</strong></span>
            </div>
          </div>
          <div className="flex sm:flex-col gap-2 shrink-0">
            {canEdit && (
              <button className="btn btn-secondary btn-sm" onClick={() => openForm('team', team)}>
                <Pencil size={14} />تعديل الفريق
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => openExport({ kind: 'team', id })}>
              <Download size={14} />بوستر الفريق
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mt-5">
          <section className="rounded-xl bg-black/15 border border-slate-700/40 p-4">
            <h2 className="text-xs font-bold text-mint mb-2">الإدارة</h2>
            <p className="text-xs text-slate-300 leading-7">{(team.administrators || []).join('، ') || 'لم تُسجل أسماء الإداريين بعد'}</p>
          </section>
          <section className="rounded-xl bg-black/15 border border-slate-700/40 p-4">
            <h2 className="text-xs font-bold text-mint mb-2">الكادر التدريبي</h2>
            <p className="text-xs text-slate-300 leading-7">المدرب الرئيسي: {team.manager || 'غير مسجل'}{(team.assistantCoaches || []).length ? ` · مساعدو المدرب: ${team.assistantCoaches.join('، ')}` : ' · لا يوجد مساعد مدرب مسجل'}</p>
          </section>
        </div>

        {stats && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-6 pt-6 border-t border-slate-700/40 text-center">
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">لعب</div><div className="text-lg font-bold num">{stats.played}</div></div>
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">فاز</div><div className="text-lg font-bold text-emerald-400 num">{stats.won}</div></div>
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">تعادل</div><div className="text-lg font-bold text-amber-400 num">{stats.drawn}</div></div>
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">خسر</div><div className="text-lg font-bold text-rose-400 num">{stats.lost}</div></div>
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">له / عليه</div><div className="text-lg font-bold num">{stats.gf}:{stats.ga}</div></div>
            <div className="p-2 rounded-lg bg-black/20"><div className="text-xs muted">نقاط</div><div className="text-lg font-black text-mint num">{stats.points}</div></div>
          </div>
        )}
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'players' ? 'active' : ''}`} onClick={() => setTab('players')}>قائمة اللاعبين ({squadPlayers.length})</button>
        <button className={`tab ${tab === 'matches' ? 'active' : ''}`} onClick={() => setTab('matches')}>المباريات ({matches.length})</button>
        <button className={`tab ${tab === 'gallery' ? 'active' : ''}`} onClick={() => setTab('gallery')}>معرض الصور ({gallery.length})</button>
      </div>

      {tab === 'players' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex gap-1 overflow-x-auto pb-1">
              {['all', 'GK', 'DEF', 'MID', 'FW'].map(pos => (
                <button key={pos} className={`btn btn-sm ${position === pos ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPosition(pos)}>
                  {pos === 'all' ? 'الكل' : positionLabels[pos]}
                </button>
              ))}
            </div>
            {canEdit && (
              <div className="flex gap-2 flex-wrap">
                <button className="btn btn-primary btn-sm" onClick={() => openForm('player', { teamId: id })}>
                  <Plus size={14} />إضافة لاعب
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => openForm('playersBulk', { teamId: id })}>
                  <UploadCloud size={14} />إضافة قائمة
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {roster.map(p => (
              <Link key={p.id} href={`/players/${p.id}`} className="panel p-3 flex items-center justify-between gap-3 hover:border-mint/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar name={p.name} photo={p.photo} />
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{p.name}</div>
                    <div className="text-xs muted flex items-center gap-2">
                      <span>{positionLabels[p.position]}</span>
                      {p.age > 0 && <span>· {p.age} سنة</span>}
                    </div>
                  </div>
                </div>
                <div className="text-lg font-black text-mint num px-2">#{p.number}</div>
              </Link>
            ))}
            {!roster.length && <EmptyState icon={Shirt} title="لا يوجد لاعبون" description="لم تتم إضافة لاعبين في هذا المركز بعد" />}
          </div>
        </div>
      )}

      {tab === 'matches' && (
        <div className="space-y-3">
          {matches.map(m => <MatchRow key={m.id} match={m} />)}
          {!matches.length && <EmptyState icon={CalendarDays} title="لا توجد مباريات" description="لم تسجل مباريات لهذا الفريق بعد" />}
        </div>
      )}

      {tab === 'gallery' && (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex justify-end">
              <button className="btn btn-primary btn-sm" onClick={() => openForm('gallery', { teamId: id })}>
                <Plus size={14} />إضافة صورة
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {gallery.map(item => (
              <div key={item.id} className="panel p-2 group relative overflow-hidden aspect-square cursor-pointer" onClick={() => setPhoto({ url: item.url, caption: item.caption })}>
                <img src={item.url} alt={item.caption} className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform" />
                {item.caption && <div className="absolute inset-x-2 bottom-2 p-2 bg-black/70 backdrop-blur-sm text-xs rounded truncate text-white">{item.caption}</div>}
              </div>
            ))}
            {!gallery.length && <EmptyState icon={Trophy} title="المعرض فارغ" description="لم يرفع الفريق لقطات أو صوراً حتى الآن" />}
          </div>
        </div>
      )}

      {articles.length > 0 && (
        <div className="mt-8 space-y-4">
          <div className="section-head">
            <h2><Newspaper size={18} className="mint" />آخر أخبار {team.name}</h2>
            <FullLink href="/news">كل الأخبار</FullLink>
          </div>
          <div className="news-grid">{articles.slice(0, 2).map(n => <NewsCard key={n.id} article={n} />)}</div>
        </div>
      )}
      {photo && <Modal title={photo.caption} onClose={() => setPhoto(null)} wide><img src={photo.url} alt={photo.caption} className="w-full max-h-[70vh] object-contain rounded-lg" /></Modal>}
    </>
  );
}

export function MatchDetail({ id }: { id: number }) {
  const { data, act, openForm, openExport, remove } = useApp();
  const match = data.matches.find(m => m.id === id);
  const [activeTab, setActiveTab] = useState<'events' | 'info' | 'lineup' | 'report'>(
    match?.status === 'scheduled' ? 'info' : 'events'
  );
  const [lineupTeam, setLineupTeam] = useState<number>(match?.homeId ?? 0);
  const [selectedRefereeId, setSelectedRefereeId] = useState<number | null>(null);

  useEffect(() => {
    if (!match) return;
    setActiveTab(match.status === 'scheduled' ? 'info' : 'events');
    setLineupTeam(match.homeId);
    setSelectedRefereeId(null);
  }, [match]);

  if (!match) return <div className="panel p-8 text-center text-muted">المباراة غير موجودة</div>;

  const home = data.teams.find(t => t.id === match.homeId);
  const away = data.teams.find(t => t.id === match.awayId);
  const tournament = data.tournaments.find(t => t.id === match.tournamentId);
  const events = (data.events || []).filter(e => e.matchId === id).sort((a, b) => a.minute - b.minute);
  const motmPlayer = match.motmPlayerId ? data.players.find(p => p.id === match.motmPlayerId) : null;
  const isSuper = data.me?.role === 'super';
  // Match assignments store the referee profile ID; referee accounts use a
  // separate user ID. Resolve the linked profile before showing event controls.
  const refereeProfile = data.referees.find(referee => referee.userId === data.me?.id);
  const canEdit = isSuper || Boolean(data.me?.permissions?.canEditMatches) || (data.me?.role === 'referee' && match.refereeId === refereeProfile?.id);
  const isAdminDecision = Boolean(
    match.report && (match.report.includes('خسارة الفريقين') || match.report.includes('قرار إداري'))
  );

  const firstHalfEvents = events.filter(e => e.minute > 0 && e.minute <= 45);
  const secondHalfEvents = events.filter(e => e.minute > 45);
  const otherEvents = events.filter(e => e.minute <= 0);

  const renderTimelineEvent = (e: (typeof events)[number]) => {
    const player = e.playerId ? data.players.find(p => p.id === e.playerId) : null;
    const team = data.teams.find(t => t.id === e.teamId);
    const subOut = e.type === 'sub' && e.assistId ? data.players.find(p => p.id === e.assistId) : null;
    const assist = e.type === 'goal' && e.assistId ? data.players.find(p => p.id === e.assistId) : null;
    const isHome = e.teamId === match.homeId;

    return (
      <div key={e.id} className="relative flex items-center justify-between w-full my-3 group">
        {/* جهة اليمين: أحداث المضيف */}
        <div className="w-[44%] flex justify-end">
          {isHome ? (
            <div className="bg-[#142628]/85 border border-[#1f3b38] rounded-xl p-3 w-full max-w-[280px] shadow-sm text-right">
              <div className="flex items-center justify-between gap-1.5 flex-row-reverse mb-1">
                <span className="font-bold text-sm text-white truncate">
                  {player?.name || e.recordedName || 'غير مسجل'}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-mint font-semibold">
                  {team?.name}
                </span>
              </div>
              {e.type === 'sub' ? (
                <div className="text-xs space-y-0.5 mt-1 border-t border-white/5 pt-1 text-slate-300">
                  <div className="text-emerald-400 flex items-center gap-1 justify-end font-medium">
                    <span>{player?.name || 'بديل'}</span>
                    <span className="text-[11px]">🔺 دخول:</span>
                  </div>
                  {subOut && (
                    <div className="text-rose-400 flex items-center gap-1 justify-end">
                      <span>{subOut.name}</span>
                      <span className="text-[11px]">🔻 خروج:</span>
                    </div>
                  )}
                </div>
              ) : assist ? (
                <span className="text-xs text-slate-400 block mt-0.5">
                  صناعة: {assist.name}
                </span>
              ) : null}
              {canEdit && (
                <div className="flex justify-start mt-1">
                  <button 
                    className="text-slate-500 hover:text-rose-400 p-0.5 transition-colors"
                    onClick={() => remove('event.delete', e.id, 'حذف هذا الحدث من المباراة؟')}
                    title="حذف الحدث"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ) : <div />}
        </div>

        {/* المحور الوسطي: شارة الدقيقة والأيقونة */}
        <div className="relative z-10 flex flex-col items-center justify-center shrink-0 w-12">
          <div className="w-9 h-9 rounded-full bg-[#10241e] border-2 border-mint flex items-center justify-center shadow-[0_0_12px_rgba(120,223,171,0.25)]">
            {e.type === 'goal' && <Goal size={16} className="text-emerald-400" />}
            {e.type === 'penalty' && <Goal size={16} className="text-emerald-300" />}
            {e.type === 'yellow' && <div className="w-3 h-4 bg-amber-400 rounded-[2px]" />}
            {e.type === 'red' && <div className="w-3 h-4 bg-rose-500 rounded-[2px]" />}
            {e.type === 'sub' && <ArrowLeftRight size={15} className="text-cyan-400" />}
            {e.type === 'own-goal' && <Goal size={16} className="text-rose-400" />}
          </div>
          <span className="text-[11px] font-black text-mint mt-1 num font-mono">
            {e.minute > 0 ? `${e.minute}'` : '—'}
          </span>
        </div>

        {/* جهة اليسار: أحداث الضيف */}
        <div className="w-[44%] flex justify-start">
          {!isHome ? (
            <div className="bg-[#18232c]/85 border border-[#233543] rounded-xl p-3 w-full max-w-[280px] shadow-sm text-left">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="font-bold text-sm text-white truncate">
                  {player?.name || e.recordedName || 'غير مسجل'}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-semibold">
                  {team?.name}
                </span>
              </div>
              {e.type === 'sub' ? (
                <div className="text-xs space-y-0.5 mt-1 border-t border-white/5 pt-1 text-slate-300">
                  <div className="text-emerald-400 flex items-center gap-1 justify-start font-medium">
                    <span className="text-[11px]">دخول 🔺:</span>
                    <span>{player?.name || 'بديل'}</span>
                  </div>
                  {subOut && (
                    <div className="text-rose-400 flex items-center gap-1 justify-start">
                      <span className="text-[11px]">خروج 🔻:</span>
                      <span>{subOut.name}</span>
                    </div>
                  )}
                </div>
              ) : assist ? (
                <span className="text-xs text-slate-400 block mt-0.5">
                  صناعة: {assist.name}
                </span>
              ) : null}
              {canEdit && (
                <div className="flex justify-end mt-1">
                  <button 
                    className="text-slate-500 hover:text-rose-400 p-0.5 transition-colors"
                    onClick={() => remove('event.delete', e.id, 'حذف هذا الحدث من المباراة؟')}
                    title="حذف الحدث"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ) : <div />}
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHeading eyebrow={tournament?.name || 'مباراة رسمية'} title={`${home?.name || 'المضيف'} × ${away?.name || 'الضيف'}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <ViewCounter type="match" id={id} views={match.views} />
          {canEdit && (
            <>
              <button className="btn btn-secondary btn-sm flex items-center gap-1.5" onClick={() => openForm('score', match)}>
                <Pencil size={14} />
                <span>الحالة والنتيجة</span>
              </button>

              {match.status !== 'finished' && (() => {
                const p = match.clockPeriod || '';
                const step = p === 'first' 
                  ? ['half', 'نهاية الشوط الأول (الاستراحة)'] 
                  : p === 'half' 
                  ? ['second', 'بدء الشوط الثاني'] 
                  : p === 'second' 
                  ? ['end', 'صافرة نهاية المباراة'] 
                  : ['first', 'بدء المباراة (الشوط الأول)'];
                return (
                  <button 
                    className="btn btn-primary btn-sm flex items-center gap-1.5" 
                    onClick={() => act('match.clock', { id, step: step[0] })}
                  >
                    <Clock3 size={14} />
                    <span>{step[1]}</span>
                  </button>
                );
              })()}

              {match.status === 'live' && (
                <button 
                  className="btn btn-ghost btn-sm text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 flex items-center gap-1"
                  onClick={() => {
                    if (confirm('هل تريد إلغاء بدء المباراة وإعادتها لوضع (لم تبدأ)؟')) {
                      act('match.clock', { id, step: 'reset' });
                    }
                  }}
                  title="تراجع عن البدء وإعادة المباراة إلى لم تبدأ"
                >
                  <RotateCcw size={13} />
                  <span>إلغاء البدء</span>
                </button>
              )}
            </>
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => openExport({ kind: 'match', id })}>
            <Download size={14} />بوستر المباراة
          </button>
        </div>
      </PageHeading>

      <div className="panel p-6 sm:p-10 relative overflow-hidden bg-gradient-to-b from-[#122822] via-[#0d1e1c] to-[#0a1416] border-[#1d3d34] shadow-xl rounded-2xl">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-6 pb-4 border-b border-white/10">
          <span className="flex items-center gap-1.5">
            <Trophy size={14} className="text-gold" />
            {tournament?.name} {match.round ? `· ${match.round}` : ''}
          </span>
          <div className="flex items-center gap-2">
            {isAdminDecision && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[11px] font-bold">
                <Scale size={12} />
                قرار إداري
              </span>
            )}
            <MatchStatus match={match} />
          </div>
        </div>

        <div className="grid grid-cols-3 items-center gap-4">
          <Link href={`/teams/${home?.id}`} className="flex flex-col items-center text-center gap-2 group">
            <div className="p-2 rounded-2xl bg-black/20 border border-white/5 group-hover:border-mint/40 transition-colors">
              <TeamCrest team={home} size={72} />
            </div>
            <span className="font-bold text-base sm:text-lg text-slate-100 group-hover:text-mint transition-colors">
              {home?.name || 'صاحب الأرض'}
            </span>
          </Link>

          <div className="flex flex-col items-center justify-center text-center">
            {match.status === 'scheduled' ? (
              <div className="p-3 rounded-xl bg-black/30 border border-white/5 space-y-1">
                <span className="text-xs font-semibold text-mint block">
                  {match.date ? arabicDate(match.date) : 'الموعد يحدد لاحقاً'}
                </span>
                {match.time && <span className="text-[11px] text-slate-400">{arabicTime(match.time)}</span>}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <div className="text-4xl md:text-6xl font-black tracking-tight text-white flex items-center justify-center gap-2 num" dir="rtl">
                  <span>{match.homeScore}</span>
                  <span className="text-mint">:</span>
                  <span>{match.awayScore}</span>
                </div>

                {match.status === 'live' && (
                  <div className="mt-2">
                    <MatchClock match={match} half={data.moderation?.halfMinutes || 45} />
                  </div>
                )}

                {match.penaltyHome !== null && match.penaltyAway !== null && (match.penaltyHome > 0 || match.penaltyAway > 0) && (
                  <span className="text-xs text-amber-300 font-medium mt-1" dir="rtl">
                    ركلات الترجيح ({match.penaltyHome} - {match.penaltyAway})
                  </span>
                )}
              </div>
            )}
          </div>

          <Link href={`/teams/${away?.id}`} className="flex flex-col items-center text-center gap-2 group">
            <div className="p-2 rounded-2xl bg-black/20 border border-white/5 group-hover:border-mint/40 transition-colors">
              <TeamCrest team={away} size={72} />
            </div>
            <span className="font-bold text-base sm:text-lg text-slate-100 group-hover:text-mint transition-colors">
              {away?.name || 'الضيف'}
            </span>
          </Link>
        </div>

        {isAdminDecision && (
          <div className="mt-5 mx-auto max-w-2xl rounded-xl bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-orange-500/15 border border-amber-400/35 px-4 py-3 shadow-[0_0_24px_rgba(245,158,11,0.12)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-center sm:text-right">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                <Scale size={18} />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-black text-amber-200 flex items-center justify-center sm:justify-start gap-1.5">
                  <span>قرار إداري — انسحاب الفريقين</span>
                  <span className="px-1.5 py-0.5 rounded bg-black/30 text-[10px] font-mono text-amber-300">0 - 3</span>
                </div>
                <p className="text-[11px] text-amber-100/80">
                  تُسجل خسارة كل فريق 0-3 دون منح نقاط أو فائز لأي طرف.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className="btn btn-sm bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/35 shrink-0 !text-xs"
            >
              قراءة التقرير
            </button>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-center gap-6 text-xs text-slate-400 flex-wrap">
          <span className="flex items-center gap-1.5">
            <MapPin size={13} className="text-mint" />
            {match.stadium || 'ملعب المنار'}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={13} className="text-mint" />
            {match.date ? arabicDate(match.date) : 'قريباً'}
          </span>
          {match.time && (
            <span className="flex items-center gap-1.5">
              <Clock3 size={13} className="text-mint" />
              {arabicTime(match.time)}
            </span>
          )}
        </div>

        {motmPlayer && (
          <div className="mt-5 p-3 rounded-xl bg-gradient-to-r from-amber-500/10 via-amber-500/20 to-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <Star size={16} />
              </div>
              <div>
                <span className="text-[10px] text-amber-300 font-bold block">رجل المباراة الرسمي (MOTM)</span>
                <span className="text-sm font-black text-white">{motmPlayer.name} (#{motmPlayer.number})</span>
              </div>
            </div>
            <Link href={`/players/${motmPlayer.id}`} className="btn btn-gold btn-sm !text-xs">
              ملف اللاعب
            </Link>
          </div>
        )}
      </div>

      <div className="tabs">
        <button className={`tab ${activeTab === 'events' ? 'active' : ''}`} onClick={() => setActiveTab('events')}>
          الخط الزمني والأحداث ({events.length})
        </button>
        <button className={`tab ${activeTab === 'info' ? 'active' : ''}`} onClick={() => setActiveTab('info')}>
          معلومات اللقاء والطاقم
        </button>
        <button className={`tab ${activeTab === 'lineup' ? 'active' : ''}`} onClick={() => setActiveTab('lineup')}>
          التشكيلة والخطة
        </button>
        {match.report && (
          <button className={`tab ${activeTab === 'report' ? 'active' : ''}`} onClick={() => setActiveTab('report')}>
            التقرير الفني
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'events' && (
            <div className="space-y-6">
              {canEdit && (
                <div className="flex justify-end">
                  <button className="btn btn-primary btn-sm" onClick={() => openForm('event', { matchId: id })}>
                    <Plus size={14} />تسجيل حدث جديد
                  </button>
                </div>
              )}

              {/* ترويسة الفرق فوق الخط الزمني */}
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 px-4 py-2 bg-black/20 rounded-lg border border-white/5">
                <span className="text-right text-mint flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-mint" />
                  {home?.name || 'المضيف (صاحب الأرض)'}
                </span>
                <span className="text-slate-500 text-[11px]">عمود الدقائق</span>
                <span className="text-left text-cyan-300 flex items-center gap-1.5">
                  {away?.name || 'الضيف'}
                  <span className="w-2 h-2 rounded-full bg-cyan-300" />
                </span>
              </div>

              <div className="relative">
                {/* الخط الوسطي النازل */}
                <div className="absolute top-4 bottom-4 left-1/2 -translate-x-1/2 w-[2px] bg-gradient-to-b from-mint/50 via-slate-600/40 to-amber-400/50 pointer-events-none" />

                {/* صافرة البداية */}
                <div className="relative z-10 flex justify-center my-3">
                  <div className="px-3 py-1 rounded-full bg-[#10241e] border border-mint/40 text-[11px] font-bold text-mint shadow-sm">
                    ⏱️ انطلاق الشوط الأول (د 0')
                  </div>
                </div>

                {firstHalfEvents.length > 0 && firstHalfEvents.map(renderTimelineEvent)}

                {/* استراحة الشوط الأول */}
                <div className="relative z-10 flex justify-center my-4">
                  <div className="px-4 py-1.5 rounded-full bg-[#142628] border border-white/10 text-xs font-bold text-slate-200 shadow-md flex items-center gap-2">
                    <span>⏸️ نهاية الشوط الأول (الاستراحة)</span>
                  </div>
                </div>

                {/* انطلاق الشوط الثاني */}
                <div className="relative z-10 flex justify-center my-3">
                  <div className="px-3 py-1 rounded-full bg-[#10241e] border border-amber-400/40 text-[11px] font-bold text-amber-300 shadow-sm">
                    ▶️ انطلاق الشوط الثاني (د 46')
                  </div>
                </div>

                {secondHalfEvents.length > 0 && secondHalfEvents.map(renderTimelineEvent)}

                {otherEvents.length > 0 && (
                  <>
                    <div className="relative z-10 flex justify-center my-4">
                      <div className="px-3 py-1 rounded-full bg-black/40 border border-slate-700 text-[11px] text-slate-400">
                        أحداث إضافية غير محددة الدقيقة
                      </div>
                    </div>
                    {otherEvents.map(renderTimelineEvent)}
                  </>
                )}

                {/* صافرة النهاية عند انتهاء اللقاء */}
                {match.status === 'finished' && (
                  <div className="relative z-10 flex justify-center mt-5">
                    <div className={`px-5 py-2 rounded-full border text-xs font-black text-white shadow-lg flex items-center gap-2 ${
                      isAdminDecision
                        ? 'bg-gradient-to-r from-amber-700/35 via-amber-500/20 to-amber-700/35 border-amber-400/70'
                        : 'bg-gradient-to-r from-emerald-600/30 via-mint/20 to-emerald-600/30 border-mint'
                    }`}>
                      <span>🏁 صافرة النهاية والنتيجة المعتمدة</span>
                      <span className={`${isAdminDecision ? 'text-amber-300' : 'text-mint'} num`}>
                        {match.homeScore} - {match.awayScore}
                      </span>
                      {isAdminDecision && <span className="text-[10px] text-amber-200/90">(قرار إداري)</span>}
                    </div>
                  </div>
                )}
              </div>

              {!events.length && (
                <EmptyState icon={Clock3} title="لا توجد أحداث بعد" description="ستظهر الأهداف والبطاقات والتبديلات هنا فور تسجيلها." />
              )}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="panel p-6 space-y-4">
              <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                <Info size={18} className="text-mint" />بطاقة المباراة الإدارية
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3 rounded-lg bg-black/20 space-y-1">
                  <span className="text-xs text-slate-400 block">حكم الساحة المعتمد</span>
                  {match.refereeId ? (
                    <button
                      type="button"
                      onClick={() => setSelectedRefereeId(match.refereeId)}
                      className="text-mint font-bold hover:underline cursor-pointer"
                    >
                      {data.referees?.find(r => r.id === match.refereeId)?.name || 'لم يُحدد'}
                    </button>
                  ) : (
                    <span className="font-bold text-slate-200">لم يُحدد</span>
                  )}
                </div>
                <div className="p-3 rounded-lg bg-black/20 space-y-1">
                  <span className="text-xs text-slate-400 block">مشرف المباراة</span>
                  <span className="font-bold text-slate-200">{match.supervisor || 'اللجنة الفنية'}</span>
                </div>
                <div className="p-3 rounded-lg bg-black/20 space-y-1">
                  <span className="text-xs text-slate-400 block">رقم كشف المباراة</span>
                  <span className="font-bold text-slate-200 num">{match.sheetNumber ? `#${match.sheetNumber}` : '—'}</span>
                </div>
                <div className="p-3 rounded-lg bg-black/20 space-y-1">
                  <span className="text-xs text-slate-400 block">مرحلة اللقاء</span>
                  <span className="font-bold text-slate-200">{match.round || match.stage || 'دوري المجموعات'}</span>
                </div>
              </div>

              {match.refereeNames && match.refereeNames.length > 0 && (
                <div className="pt-3 border-t border-white/5 space-y-2">
                  <span className="text-xs text-slate-400 block font-semibold">طاقم التحكيم المساعد:</span>
                  <div className="flex gap-2 flex-wrap">
                    {match.refereeNames.map((name, i) => (
                      <span key={i} className="badge badge-muted text-xs">{name}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'lineup' && (
            <div className="space-y-4">
              <div className="flex gap-2 p-1 bg-black/30 rounded-lg max-w-xs">
                <button className={`btn btn-sm flex-1 ${lineupTeam === match.homeId ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setLineupTeam(match.homeId)}>
                  {home?.name}
                </button>
                <button className={`btn btn-sm flex-1 ${lineupTeam === match.awayId ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setLineupTeam(match.awayId)}>
                  {away?.name}
                </button>
              </div>
              <LineupBuilder matchId={id} teamId={lineupTeam} />
            </div>
          )}

          {activeTab === 'report' && match.report && (
            <div className="panel p-6 space-y-3">
              <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                <Newspaper size={18} className="text-mint" />تقرير حكم ومراقب اللقاء
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-black/20 p-4 rounded-xl border border-white/5">
                {match.report}
              </p>
            </div>
          )}

          <Comments targetType="match" targetId={id} />
        </div>

        <div className="space-y-6">
          <div className="panel p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
              <Trophy size={16} className="text-gold" />جدول الترتيب السريع
            </h3>
            {tournament && <StandingsTable tournamentId={tournament.id} compact limit={5} />}
            <Link href={`/tournaments/${tournament?.id}`} className="btn btn-secondary btn-sm w-full text-center block">
              عرض الجدول الكامل
            </Link>
          </div>
        </div>
      </div>

      {selectedRefereeId !== null && (
        <RefereeCardModal refereeId={selectedRefereeId} onClose={() => setSelectedRefereeId(null)} />
      )}
    </>
  );
}

export function PlayerDetail({ id }: { id: number }) { 
  return <PlayerProfile id={id} />; 
}

export function NewsDetail({ id }: { id: number }) {
  const { data, openForm, remove } = useApp();
  const article = data.news.find(n => n.id === id);
  if (!article) return <div className="panel p-8 text-center text-muted">الخبر غير موجود</div>;
  const canEdit = data.me?.role === 'super';

  return (
    <article className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link href="/news" className="text-link flex items-center gap-1 text-sm">
          <ArrowLeft size={16} />العودة إلى الأخبار
        </Link>
        <div className="flex items-center gap-2">
          <ViewCounter type="news" id={id} views={article.views} />
          {canEdit && (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => openForm('news', article)}>
                <Pencil size={14} />تعديل الخبر
              </button>
              <button className="btn btn-secondary btn-sm text-rose-400" onClick={() => remove('news.delete', id, 'حذف هذا الخبر؟')}>
                <Trash2 size={14} />حذف
              </button>
            </>
          )}
        </div>
      </div>

      <div className="panel p-6 md:p-8 space-y-6">
        <div className="space-y-3">
          <span className="badge badge-mint">{article.category}</span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-100 leading-tight">{article.title}</h1>
          <p className="text-xs text-slate-400">
            {arabicDate(article.createdAt instanceof Date ? article.createdAt.toISOString() : String(article.createdAt))}
          </p>
        </div>

        {article.image && (
          <div className="rounded-xl overflow-hidden border border-white/10 aspect-video bg-black/40">
            <img src={article.image} alt={article.title} className="w-full h-full object-cover" />
          </div>
        )}

        <div className="prose prose-invert max-w-none text-slate-300 leading-relaxed whitespace-pre-line text-sm md:text-base">
          {article.body}
        </div>
      </div>

      <Comments targetType="news" targetId={id} />
    </article>
  );
}
