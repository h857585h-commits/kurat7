'use client';
import { useState } from 'react';
import Link from '@/lib/next-shims/link';
import { 
  MapPin, CalendarDays, Trophy, Pencil, Plus, Download, UserRound, Shirt, 
  ArrowLeft, Clock3, Flag, Goal, RectangleVertical, ArrowLeftRight, Trash2, 
  Share2, Users, History, Info, ListOrdered, Newspaper, Star, Sparkles, Shield, Award, RotateCcw 
} from 'lucide-react';
import { useApp } from './context';
import { PageHeading, TeamCrest, EmptyState, Modal, FullLink } from './ui';
import { MatchRow, MatchStatus, NewsCard, StandingsTable } from './cards';
import { Comments, ViewCounter } from './engagement';
import { LineupBuilder } from './lineup';
import { PlayerProfile } from './player-profile';
import { calculateTable, positionLabels, arabicDate, arabicTime } from '@/lib/stats';
import { MatchClock } from './times';

function PlayerAvatar({ name, photo, className = '' }: { name: string; photo?: string; className?: string }) {
  return (
    <div className={`player-avatar ${className}`}>
      {photo ? <img src={photo} alt={name} /> : <span>{name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span>}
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
  const roster = data.players.filter(p => p.teamId === id && (position === 'all' || p.position === position));
  const matches = data.matches.filter(m => m.homeId === id || m.awayId === id).sort((a, b) => b.date.localeCompare(a.date));
  const gallery = data.gallery.filter(g => g.teamId === id);
  const articles = data.news.filter(n => n.teamId === id);
  const nextMatch = matches.find(m => m.status === 'scheduled');

  return (
    <>
      <PageHeading eyebrow="هويتنا من هوية الحي" title={team.name}>
        <div className="flex items-center gap-3">
          <ViewCounter type="team" id={id} views={team.views} />
          {canEdit && (
            <button className="btn btn-secondary btn-sm" onClick={() => openForm('team', { ...team, achievements: team.achievements.join('\n') })}>
              <Pencil size={14} />تعديل الفريق
            </button>
          )}
        </div>
      </PageHeading>

      <section className="panel profile-hero" style={{ borderRight: `4px solid ${team.color}` }}>
        <TeamCrest team={team} size={115} />
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1>{team.name}</h1>
            <span className="badge badge-green">فريق شعبي معتمد</span>
          </div>
          <p className="mt-1">{team.neighborhood} <span className="mx-2 opacity-40">•</span> منذ {team.founded}</p>
          <div className="profile-meta">
            <span><MapPin size={14} />{team.stadium}</span>
            <span><UserRound size={14} />{team.manager}</span>
            <span><Users size={14} />{data.players.filter(p => p.teamId === id).length} لاعباً</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-secondary" onClick={() => openExport({ kind: 'team', teamId: id })}>
            <Download size={15} />بطاقة الفريق
          </button>
          <button className="btn btn-primary" onClick={() => openExport({ kind: 'lineup', id: nextMatch?.id || matches[0]?.id, teamId: id })}>
            <Download size={16} />بوستر التشكيلة
          </button>
        </div>
      </section>

      <div className="panel stat-strip team-stat-strip">
        {[[stats.played, 'لعب'], [stats.won, 'فوز'], [stats.drawn, 'تعادل'], [stats.lost, 'خسارة'], [stats.gf, 'له'], [stats.ga, 'عليه'], [stats.points, 'نقطة']].map(([value, label], i) => (
          <div key={label}><strong className={i === 6 ? 'mint' : ''}>{value}</strong><span>{label}</span></div>
        ))}
      </div>

      <div className="data-toolbar">
        <div className="tabs">
          {[['players', 'اللاعبون'], ['about', 'قصة الفريق'], ['gallery', 'معرض الصور والفيديو'], ['matches', 'المواجهات']].map(([key, label]) => (
            <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        {canEdit && (tab === 'players' || tab === 'gallery') && (
          <button className="btn btn-primary btn-sm" onClick={() => openForm(tab === 'players' ? 'player' : 'gallery', { teamId: id })}>
            <Plus size={14} />{tab === 'players' ? 'إضافة لاعب' : 'إضافة لقطة'}
          </button>
        )}
        {tab === 'players' && (
          <select className="input !w-auto !min-h-9 !py-1" value={position} onChange={e => setPosition(e.target.value)} aria-label="مراكز اللاعبين">
            <option value="all">كل المراكز</option>
            {Object.entries(positionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        )}
      </div>

      {tab === 'players' ? (
        <div className="player-grid">
          {roster.map(p => (
            <Link className="panel player-card" href={`/players/${p.id}`} key={p.id}>
              <PlayerAvatar name={p.name} photo={p.photo} />
              <div>
                <h3>{p.name}</h3>
                <p>{positionLabels[p.position]} · {p.age > 0 ? `${p.age} سنة` : 'عمر غير محدد'}</p>
              </div>
              <span className="player-number">{p.number || '—'}</span>
            </Link>
          ))}
        </div>
      ) : tab === 'about' ? (
        <div className="detail-grid">
          <div className="panel p-6">
            <h2 className="panel-title mb-5"><Shirt size={20} className="mint" />حكايتنا داخل الملعب وخارجه</h2>
            <p className="body-copy">{team.bio || 'قصة الفريق تبدأ من شغف أبناء الحي بالكرة.'}</p>
            <div className="flex gap-7 mt-7">
              <div><span className="text-xs muted block mb-2">القميص الأساسي</span><span className="w-12 h-9 rounded block border border-white/20" style={{ background: team.color }} /></div>
              <div><span className="text-xs muted block mb-2">القميص الاحتياطي</span><span className="w-12 h-9 rounded block border border-white/20" style={{ background: team.awayColor }} /></div>
            </div>
          </div>
          <div className="panel p-6">
            <h2 className="panel-title mb-5"><Trophy size={20} className="gold" />إنجازات نفخر بها</h2>
            {team.achievements.length ? team.achievements.map((a, i) => (
              <div className="flex items-center gap-3 py-4 border-b border-slate-600/30 last:border-0" key={i}>
                <Trophy size={20} className="gold" /><span className="text-sm">{a}</span>
              </div>
            )) : <p className="muted text-xs">الفريق يكتب أول فصول الإنجاز.</p>}
          </div>
        </div>
      ) : tab === 'gallery' ? (
        <div className="gallery-grid">
          {gallery.map(item => (
            <div className="gallery-item" key={item.id}>
              {item.type === 'video' ? (
                <video src={item.url} controls preload="metadata" aria-label={item.caption} />
              ) : (
                <button className="w-full h-full" onClick={() => setPhoto(item)}>
                  <img src={item.url} alt={item.caption} loading="lazy" />
                </button>
              )}
              <p className="pointer-events-none">{item.caption}</p>
              {canEdit && (
                <button className="icon-btn absolute top-2 left-2 !w-7 !h-7" aria-label="حذف اللقطة" onClick={() => remove('gallery.delete', item.id, 'هل تريد حذف هذه اللقطة من المعرض؟')}>
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          {!gallery.length && (
            <div className="col-span-full panel">
              <EmptyState title="كل لقطة تحفظ ذكرى" description="أضف صور تدريبات الفريق ومبارياته، أو رابط فيديو من لحظة لا تُنسى." />
            </div>
          )}
        </div>
      ) : (
        <div className="match-list">{matches.map(m => <MatchRow key={m.id} match={m} />)}</div>
      )}

      {articles.length > 0 && (
        <div className="mt-8">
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
  if (!match) return <div className="panel p-8 text-center text-muted">المباراة غير موجودة</div>;

  const home = data.teams.find(t => t.id === match.homeId);
  const away = data.teams.find(t => t.id === match.awayId);
  const tournament = data.tournaments.find(t => t.id === match.tournamentId);
  const events = (data.events || []).filter(e => e.matchId === id).sort((a, b) => a.minute - b.minute);
  const motmPlayer = match.motmPlayerId ? data.players.find(p => p.id === match.motmPlayerId) : null;
  const isSuper = data.me?.role === 'super';
  const canEdit = isSuper || data.me?.role === 'referee' || Boolean(data.me?.permissions?.canEditMatches);

  const [activeTab, setActiveTab] = useState<'events' | 'info' | 'lineup' | 'report'>(
    match.status === 'scheduled' ? 'info' : 'events'
  );
  const [lineupTeam, setLineupTeam] = useState<number>(match.homeId);

  const firstHalfEvents = events.filter(e => e.minute > 0 && e.minute <= 45);
  const secondHalfEvents = events.filter(e => e.minute > 45);
  const otherEvents = events.filter(e => e.minute <= 0);

  const renderEvent = (e: (typeof events)[number]) => {
    const player = e.playerId ? data.players.find(p => p.id === e.playerId) : null;
    const team = data.teams.find(t => t.id === e.teamId);
    const assist = e.assistId ? data.players.find(p => p.id === e.assistId) : null;
    const isHome = e.teamId === match.homeId;

    return (
      <div 
        key={e.id} 
        className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
          isHome ? 'bg-[#142628]/40 border-[#1f3b38]' : 'bg-[#18232c]/40 border-[#233543]'
        }`}
      >
        <span className="w-10 text-center font-bold text-mint text-sm num">
          {e.minute > 0 ? `${e.minute}'` : '—'}
        </span>
        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-black/30 border border-white/10 shrink-0">
          {e.type === 'goal' && <Goal size={16} className="text-emerald-400" />}
          {e.type === 'penalty' && <Goal size={16} className="text-emerald-300" />}
          {e.type === 'yellow' && <div className="w-3.5 h-4.5 bg-amber-400 rounded-sm" />}
          {e.type === 'red' && <div className="w-3.5 h-4.5 bg-rose-500 rounded-sm" />}
          {e.type === 'sub' && <ArrowLeftRight size={16} className="text-cyan-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-slate-100 truncate">
              {player?.name || e.recordedName || 'غير مسجل'}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10">
              {team?.name || 'الفريق'}
            </span>
          </div>
          {assist && <p className="text-[11px] text-slate-400 mt-0.5">صناعة: {assist.name}</p>}
        </div>
        {canEdit && (
          <button
            onClick={() => remove('event.delete', e.id, 'حذف هذا الحدث من المباراة؟')}
            className="text-slate-500 hover:text-rose-400 p-1.5 transition-colors"
            title="حذف"
          >
            <Trash2 size={14} />
          </button>
        )}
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
              {/* تعديل النتيجة والحالة يدوياً */}
              <button className="btn btn-secondary btn-sm flex items-center gap-1.5" onClick={() => openForm('score', match)}>
                <Pencil size={14} />
                <span>الحالة والنتيجة</span>
              </button>

              {/* أزرار مراحل وساعة المباراة */}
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

              {/* زر تراجع سريع إذا ضغطت البدء بالخطأ */}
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


      <section className="panel p-4 md:p-6 mb-6 bg-gradient-to-b from-[#13282c] to-[#0e1a1f] border border-[#1f3d3d] rounded-2xl shadow-xl">
        <div className="flex items-center justify-between text-xs text-slate-400 pb-4 mb-4 border-b border-white/10">
          <span className="flex items-center gap-1.5 text-mint font-medium">
            <Trophy size={14} />{tournament?.name} · الجولة {match.round || '1'}
          </span>
          <MatchStatus match={match} />
        </div>

        <div className="grid grid-cols-3 items-center gap-2 md:gap-6 py-2">
          <Link href={`/teams/${home?.id}`} className="flex flex-col items-center text-center gap-2 group">
            <div className="p-2 rounded-2xl bg-black/20 border border-white/5 group-hover:border-mint/40 transition-colors">
              <TeamCrest team={home} size={90} />
            </div>
            <h2 className="font-bold text-sm md:text-lg group-hover:text-mint transition-colors">{home?.name}</h2>
          </Link>

          <div className="flex flex-col items-center justify-center text-center">
            {match.status === 'scheduled' ? (
              <div className="flex flex-col items-center gap-1">
                <span className="text-3xl md:text-5xl font-black text-slate-500">VS</span>
                <span className="text-xs text-mint font-medium mt-1">
                  {match.date ? arabicDate(match.date) : 'الموعد يحدد لاحقاً'}
                </span>
                {match.time && <span className="text-[11px] text-slate-400">{arabicTime(match.time)}</span>}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                {/* تم ضبط النتيجة بنظام RTL الصريح: أهداف صاحب الأرض (اليمين) ثم الضيف (اليسار) */}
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

                {/* تظهر فقط إذا كانت هناك ركلات ترجيح حقيقية مسجلة وليست أصفاراً افتراضية */}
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
              <TeamCrest team={away} size={90} />
            </div>
            <h2 className="font-bold text-sm md:text-lg group-hover:text-mint transition-colors">{away?.name}</h2>
          </Link>
        </div>

        {motmPlayer && (
          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between bg-gold/5 p-3 rounded-xl border border-gold/20">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-gold/20 text-gold flex items-center justify-center font-bold">
                <Star size={16} />
              </span>
              <div>
                <span className="text-[10px] text-gold font-bold block">رجل المباراة الرسمي (MOTM)</span>
                <Link href={`/players/${motmPlayer.id}`} className="font-bold text-sm hover:text-mint">
                  {motmPlayer.name}
                </Link>
              </div>
            </div>
            <span className="badge badge-gold text-[10px]">⭐ 15+ RP</span>
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="data-toolbar !mb-0">
            <div className="tabs">
              <button
                className={`tab ${activeTab === 'events' ? 'active' : ''}`}
                onClick={() => setActiveTab('events')}
              >
                مجريات اللقاء ({events.length})
              </button>
              <button
                className={`tab ${activeTab === 'info' ? 'active' : ''}`}
                onClick={() => setActiveTab('info')}
              >
                معلومات اللقاء
              </button>
              <button
                className={`tab ${activeTab === 'lineup' ? 'active' : ''}`}
                onClick={() => setActiveTab('lineup')}
              >
                التشكيلات
              </button>
              {match.report && (
                <button
                  className={`tab ${activeTab === 'report' ? 'active' : ''}`}
                  onClick={() => setActiveTab('report')}
                >
                  التقرير الفني
                </button>
              )}
            </div>
            {canEdit && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => openForm('event', { matchId: id, teamId: match.homeId })}
              >
                <Plus size={14} />إضافة حدث
              </button>
            )}
          </div>

          {activeTab === 'events' && (
            <div className="panel p-6 space-y-6">
              {events.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">
                  لم يتم تسجيل أحداث في هذه المواجهة بعد.
                </p>
              ) : (
                <div className="space-y-6">
                  {firstHalfEvents.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400 pb-1 border-b border-white/5">
                        <Clock3 size={14} className="text-mint" />الشوط الأول
                      </div>
                      {firstHalfEvents.map(renderEvent)}
                    </div>
                  )}

                  {secondHalfEvents.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400 pb-1 border-b border-white/5">
                        <Clock3 size={14} className="text-mint" />الشوط الثاني
                      </div>
                      {secondHalfEvents.map(renderEvent)}
                    </div>
                  )}

                  {otherEvents.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400 pb-1 border-b border-white/5">
                        <Flag size={14} className="text-gold" />أحداث ووقائع إدارية
                      </div>
                      {otherEvents.map(renderEvent)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="panel p-6 space-y-4">
              <h3 className="font-bold text-base text-slate-200 border-b border-white/10 pb-3 flex items-center gap-2">
                <Info size={18} className="text-mint" />بطاقة المباراة الرسمية
              </h3>
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">البطولة والمرحلة</span>
                  <span className="font-bold text-slate-200">
                    {tournament?.name} · {match.round || 'الجولة الأولى'}
                  </span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">الملعب</span>
                  <span className="font-bold text-slate-200">{match.stadium || 'ملعب المنار الشعبي'}</span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">التاريخ والوقت</span>
                  <span className="font-bold text-slate-200">
                    {match.date ? arabicDate(match.date) : 'غير محدد'} {match.time ? `· ${arabicTime(match.time)}` : ''}
                  </span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">حكم الساحة</span>
                  <span className="font-bold text-slate-200">{match.referee || 'لم يحدد'}</span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">مساعدو الحكم</span>
                  <span className="font-bold text-slate-200">
                    {match.refereeNames && match.refereeNames.length > 0 ? match.refereeNames.join(' · ') : 'لم يحدد'}
                  </span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">مشرف المباراة</span>
                  <span className="font-bold text-slate-200">
                    {match.supervisor || 'لم يحدد'}
                  </span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-xs text-slate-400 block mb-1">رقم الكشف الرسمي</span>
                  <span className="font-bold text-mint font-mono">{match.sheetNumber || '—'}</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lineup' && (
            <div className="panel p-6 space-y-6">
              <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                  onClick={() => setLineupTeam(match.homeId)}
                  className={`btn btn-sm ${lineupTeam === match.homeId ? 'btn-primary' : 'btn-secondary'}`}
                >
                  تشكيلة {home?.name}
                </button>
                <button
                  onClick={() => setLineupTeam(match.awayId)}
                  className={`btn btn-sm ${lineupTeam === match.awayId ? 'btn-primary' : 'btn-secondary'}`}
                >
                  تشكيلة {away?.name}
                </button>
              </div>
              <LineupBuilder matchId={id} teamId={lineupTeam} />
            </div>
          )}

          {activeTab === 'report' && match.report && (
            <div className="panel p-6 space-y-3">
              <h3 className="font-bold text-base text-slate-200">تقرير حكم ومراقب اللقاء</h3>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-black/20 p-4 rounded-xl border border-white/5">
                {match.report}
              </p>
            </div>
          )}

          <div className="mt-8">
            <Comments targetType="match" targetId={id} />
          </div>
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
          <p className="text-xs text-slate-400">{arabicDate(article.createdAt)}</p>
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
