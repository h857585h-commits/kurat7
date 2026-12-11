'use client';
import { MatchClock } from './times';
import { useState } from 'react';
import Link from '@/lib/next-shims/link';
import { MapPin, CalendarDays, Trophy, Pencil, Plus, Download, UserRound, Shirt, ArrowLeft, Clock3, Flag, Goal, RectangleVertical, ArrowLeftRight, Trash2, Share2, ImagePlus, Users, History, Info, ListOrdered, Palette, Newspaper, Star } from 'lucide-react';
import { useApp } from './context';
import { PageHeading, TeamCrest, EmptyState, Modal, FullLink } from './ui';
import { MatchRow, MatchStatus, NewsCard, StandingsTable } from './cards';
import { Comments, ViewCounter } from './engagement';
import { LineupBuilder } from './lineup';
import { PlayerProfile } from './player-profile';
import { calculateTable, playerStats, positionLabels, arabicDate, arabicTime } from '@/lib/stats';
import { copyText } from '@/lib/utils';
function PlayerAvatar({ name, photo, className = '' }: { name: string; photo?: string; className?: string }) { return <div className={`player-avatar ${className}`}>{photo ? <img src={photo} alt={name} /> : <span>{name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span>}</div>; }
export function TeamDetail({ id }: { id: number }) {
  const { data, openForm, openExport, remove } = useApp(); const team = data.teams.find(t => t.id === id)!; const [tab, setTab] = useState('players'); const [position, setPosition] = useState('all'); const [photo, setPhoto] = useState<{ url: string; caption: string } | null>(null); const canEdit = data.me?.role === 'super' || data.me?.role === 'team' && data.me.teamId === id;
  const stats = calculateTable(data.matches, [team])[0]; const roster = data.players.filter(p => p.teamId === id && (position === 'all' || p.position === position)); const matches = data.matches.filter(m => m.homeId === id || m.awayId === id).sort((a, b) => b.date.localeCompare(a.date)); const gallery = data.gallery.filter(g => g.teamId === id); const articles = data.news.filter(n => n.teamId === id); const nextMatch = matches.find(m => m.status === 'scheduled');
  return <><PageHeading eyebrow="هويتنا من هوية الحي" title={team.name}><div className="flex items-center gap-3"><ViewCounter type="team" id={id} views={team.views} />{canEdit && <button className="btn btn-secondary btn-sm" onClick={() => openForm('team', { ...team, achievements: team.achievements.join('\n') })}><Pencil size={14} />تعديل الفريق</button>}</div></PageHeading><section className="panel profile-hero" style={{ borderRight: `4px solid ${team.color}` }}><TeamCrest team={team} size={115} /><div className="flex-1"><div className="flex items-center gap-3"><h1>{team.name}</h1><span className="badge badge-green">فريق شعبي معتمد</span></div><p className="mt-1">{team.neighborhood} <span className="mx-2 opacity-40">•</span> منذ {team.founded}</p><div className="profile-meta"><span><MapPin size={14} />{team.stadium}</span><span><UserRound size={14} />{team.manager}</span><span><Users size={14} />{data.players.filter(p => p.teamId === id).length} لاعباً</span></div></div><div className="flex gap-2 flex-wrap"><button className="btn btn-secondary" onClick={() => openExport({ kind: 'team', teamId: id })}><Download size={15} />بطاقة الفريق</button><button className="btn btn-primary" onClick={() => openExport({ kind: 'lineup', id: nextMatch?.id || matches[0]?.id, teamId: id })}><Download size={16} />بوستر التشكيلة</button></div></section><div className="panel stat-strip team-stat-strip">{[[stats.played, 'لعب'], [stats.won, 'فوز'], [stats.drawn, 'تعادل'], [stats.lost, 'خسارة'], [stats.gf, 'له'], [stats.ga, 'عليه'], [stats.points, 'نقطة']].map(([value, label], i) => <div key={label}><strong className={i === 6 ? 'mint' : ''}>{value}</strong><span>{label}</span></div>)}</div><div className="data-toolbar"><div className="tabs">{[['players', 'اللاعبون'], ['about', 'قصة الفريق'], ['gallery', 'معرض الصور والفيديو'], ['matches', 'المواجهات']].map(([key, label]) => <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>)}</div>{canEdit && (tab === 'players' || tab === 'gallery') && <button className="btn btn-primary btn-sm" onClick={() => openForm(tab === 'players' ? 'player' : 'gallery', { teamId: id })}><Plus size={14} />{tab === 'players' ? 'إضافة لاعب' : 'إضافة لقطة'}</button>}{tab === 'players' && <select className="input !w-auto !min-h-9 !py-1" value={position} onChange={e => setPosition(e.target.value)} aria-label="مراكز اللاعبين"><option value="all">كل المراكز</option>{Object.entries(positionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}</div>{tab === 'players' ? <div className="player-grid">{roster.map(p => <Link className="panel player-card" href={`/players/${p.id}`} key={p.id}><PlayerAvatar name={p.name} photo={p.photo} /><div><h3>{p.name}</h3><p>{positionLabels[p.position]} · {p.age > 0 ? `${p.age} سنة` : 'عمر غير محدد'}</p></div><span className="player-number">{p.number || '—'}</span></Link>)}</div> : tab === 'about' ? <div className="detail-grid"><div className="panel p-6"><h2 className="panel-title mb-5"><Shirt size={20} className="mint" />حكايتنا داخل الملعب وخارجه</h2><p className="body-copy">{team.bio || 'قصة الفريق تبدأ من شغف أبناء الحي بالكرة.'}</p><div className="flex gap-7 mt-7"><div><span className="text-xs muted block mb-2">القميص الأساسي</span><span className="w-12 h-9 rounded block border border-white/20" style={{ background: team.color }} /></div><div><span className="text-xs muted block mb-2">القميص الاحتياطي</span><span className="w-12 h-9 rounded block border border-white/20" style={{ background: team.awayColor }} /></div></div></div><div className="panel p-6"><h2 className="panel-title mb-5"><Trophy size={20} className="gold" />إنجازات نفخر بها</h2>{team.achievements.length ? team.achievements.map((a, i) => <div className="flex items-center gap-3 py-4 border-b border-slate-600/30 last:border-0" key={i}><Trophy size={20} className="gold" /><span className="text-sm">{a}</span></div>) : <p className="muted text-xs">الفريق يكتب أول فصول الإنجاز.</p>}</div></div> : tab === 'gallery' ? <div className="gallery-grid">{gallery.map(item => <div className="gallery-item" key={item.id}>{item.type === 'video' ? <video src={item.url} controls preload="metadata" aria-label={item.caption} /> : <button className="w-full h-full" onClick={() => setPhoto(item)}><img src={item.url} alt={item.caption} loading="lazy" /></button>}<p className="pointer-events-none">{item.caption}</p>{canEdit && <button className="icon-btn absolute top-2 left-2 !w-7 !h-7" aria-label="حذف اللقطة" onClick={() => remove('gallery.delete', item.id, 'هل تريد حذف هذه اللقطة من المعرض؟')}><Trash2 size={13} /></button>}</div>)}{!gallery.length && <div className="col-span-full panel"><EmptyState title="كل لقطة تحفظ ذكرى" description="أضف صور تدريبات الفريق ومبارياته، أو رابط فيديو من لحظة لا تُنسى." /></div>}</div> : <div className="match-list">{matches.map(m => <MatchRow key={m.id} match={m} />)}</div>}{tab === 'players' && !roster.length && <EmptyState title="لا يوجد لاعبون في هذا المركز" />}{articles.length > 0 && <div className="mt-8"><div className="section-head"><h2><Newspaper size={18} className="mint" />آخر أخبار {team.name}</h2><FullLink href="/news">كل الأخبار</FullLink></div><div className="news-grid">{articles.slice(0, 2).map(n => <NewsCard key={n.id} article={n} />)}</div></div>}{photo && <Modal title={photo.caption} onClose={() => setPhoto(null)} wide><img src={photo.url} alt={photo.caption} className="w-full max-h-[70vh] object-contain rounded-lg" /></Modal>}</>;
}
export function MatchDetail({ id }: { id: number }) {
  const { data, act, openForm, openExport, remove } = useApp();
  const match = data.matches.find(m => m.id === id)!;
  const home = data.teams.find(t => t.id === match.homeId)!;
  const away = data.teams.find(t => t.id === match.awayId)!;
  const tournament = data.tournaments.find(t => t.id === match.tournamentId);
  const [tab, setTab] = useState<'events' | 'info' | 'lineup' | 'report'>(match.status === 'scheduled' ? 'info' : 'events');
  const [lineupTeam, setLineupTeam] = useState(match.homeId);
  const events = data.events.filter(e => e.matchId === id && e.type !== 'score').sort((a, b) => a.minute - b.minute);
  const isSuper = data.me?.role === 'super';
  const officialRef = match.refereeId ? data.referees.find(r => r.id === match.refereeId) : undefined;
  const canOfficiate = isSuper || Boolean(data.me?.permissions?.canEditMatches) || Boolean(data.me?.permissions?.canRefereeAnyMatch) || (data.me?.role === 'referee' && officialRef?.userId === data.me.id);

  // تقسيم الأحداث لشوطين حسب الدقيقة كالتطبيقات العالمية
  const firstHalfEvents = events.filter(e => e.minute > 0 && e.minute <= 45);
  const secondHalfEvents = events.filter(e => e.minute > 45);
  const otherEvents = events.filter(e => e.minute <= 0);

  const motm = match.motmPlayerId ? data.players.find(p => p.id === match.motmPlayerId) : null;
  const motmTeam = motm ? data.teams.find(t => t.id === motm.teamId) : null;

  const renderEvent = (e: typeof events[0]) => {
    const player = data.players.find(p => p.id === e.playerId);
    const assist = data.players.find(p => p.id === e.assistId);
    const team = data.teams.find(t => t.id === e.teamId);
    const isHome = e.teamId === home.id;

    return (
      <div key={e.id} className={`flex items-center gap-3 p-3 rounded-xl border border-[#273a42] bg-[#142329]/80 transition-all hover:border-[#38535e] ${isHome ? 'border-r-4 border-r-mint' : 'border-l-4 border-l-gold'}`}>
        <span className="w-10 h-10 rounded-full bg-[#1b2f37] border border-[#2d4652] flex items-center justify-center text-xs font-bold text-mint shrink-0 num">
          {e.minute > 0 ? `${e.minute}′` : '—'}
        </span>
        <div className="shrink-0">
          {e.type === 'goal' ? <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 inline-flex"><Goal size={18} /></span> :
           e.type === 'yellow' ? <span className="p-2 rounded-lg bg-amber-500/10 text-amber-400 inline-flex"><RectangleVertical size={18} fill="#f59e0b" color="#f59e0b" /></span> :
           e.type === 'red' ? <span className="p-2 rounded-lg bg-rose-500/10 text-rose-400 inline-flex"><RectangleVertical size={18} fill="#f43f5e" color="#f43f5e" /></span> :
           e.type === 'sub' ? <span className="p-2 rounded-lg bg-sky-500/10 text-sky-400 inline-flex"><ArrowLeftRight size={18} /></span> :
           <span className="p-2 rounded-lg bg-red-500/10 text-rose-400 inline-flex"><Goal size={18} /></span>}
        </div>
        <div className="flex-1 min-w-0 text-right">
          <div className="flex items-center gap-2">
            <Link href={player ? `/players/${player.id}` : '#'} className="text-xs font-bold hover:text-mint truncate">
              {player?.name || e.recordedName || 'اسم غير مسجل'}
            </Link>
            <span className="text-[10px] text-[#8aa1ab]">({team?.name || 'فريق'})</span>
          </div>
          <div className="text-[10px] text-[#8aa1ab] mt-0.5">
            {e.type === 'goal' ? 'هدف ملعوب' :
             e.type === 'yellow' ? 'بطاقة صفراء' :
             e.type === 'red' ? 'بطاقة حمراء' :
             e.type === 'sub' ? 'تبديل' : 'هدف عكسي'}
            {assist && <span className="mr-2 text-mint">· صناعة: {assist.name}</span>}
          </div>
        </div>
        {canOfficiate && (
          <button className="text-[#7d939e] hover:text-red-400 p-1" aria-label="حذف الحدث" onClick={() => remove('event.delete', e.id, 'هل تريد حذف هذا الحدث؟')}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeading eyebrow={`${tournament?.name || 'مباراة ودية'} · ${match.round || 'مواجهة الأحياء'}`} title={`${home.name} × ${away.name}`}>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-primary" onClick={() => openExport({ kind: 'match', id })}><Download size={16} />بوستر المواجهة</button>
          <button className="btn btn-secondary" onClick={() => openExport({ kind: 'report', id })}><Download size={15} />تقرير المباراة</button>
          {(isSuper || Boolean(data.me?.permissions?.canEditMatches)) && (
            <>
              <button className="btn btn-secondary" onClick={() => openForm('score', match)}><Pencil size={15} />تحديث النتيجة</button>
              {match.status !== 'finished' && (() => {
                const p = match.clockPeriod || '';
                const step = p === 'first' ? ['half', 'نهاية الشوط الأول'] : p === 'half' ? ['second', 'بدء الشوط الثاني'] : p === 'second' ? ['end', 'نهاية المباراة'] : ['first', 'بدء الشوط الأول'];
                return <button className="btn btn-primary" onClick={() => act('match.clock', { id, step: step[0] })}><Clock3 size={15} />{step[1]}</button>;
              })()}
            </>
          )}
        </div>
      </PageHeading>

      {/* بطاقة اللقاء الرئيسية المطابقة لتطبيقات الهواتف */}
      <section className="panel relative overflow-hidden mb-6 border border-[#2b3c44] shadow-lg">
        <div className="absolute inset-0 opacity-[.06] bg-cover bg-center pointer-events-none" style={{ backgroundImage: 'url(/images/stadium.jpg)' }} />
        <div className="relative p-5 sm:p-7">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-semibold text-[#8ea4ad] flex items-center gap-1.5"><Trophy size={14} className="gold" />{tournament?.name || 'مباراة ودية'} · {match.round || ''}</span>
            <MatchStatus match={match} />
          </div>

          <div className="flex items-center justify-around gap-2 py-4 sm:py-6">
            <Link href={`/teams/${home.id}`} className="flex flex-col items-center gap-2 flex-1 text-center">
              <TeamCrest team={home} size={90} />
              <h2 className="text-base sm:text-xl font-bold">{home.name}</h2>
              <span className="text-[10px] text-[#7d939e]">{home.neighborhood}</span>
            </Link>

            <div className="text-center px-2">
              <div className="text-4xl sm:text-6xl font-black num tracking-widest" dir="ltr">
                {match.status === 'scheduled' ? <span className="text-2xl sm:text-3xl text-[#6b828c]">VS</span> : <>{match.awayScore}<span className="opacity-30 mx-2">:</span>{match.homeScore}</>}
              </div>
              <div className="text-xs font-bold text-mint mt-3">
                {match.status === 'live' ? <>الدقيقة <MatchClock match={match} half={data.moderation?.halfMinutes || 45} /></> : match.status === 'finished' ? 'انتهت المباراة' : arabicTime(match.time)}
              </div>
              {match.penaltyHome !== null && <div className="text-[10px] text-[#8ea4ad] mt-1 num">ركلات الترجيح: {match.penaltyAway} - {match.penaltyHome}</div>}
            </div>

            <Link href={`/teams/${away.id}`} className="flex flex-col items-center gap-2 flex-1 text-center">
              <TeamCrest team={away} size={90} />
              <h2 className="text-base sm:text-xl font-bold">{away.name}</h2>
              <span className="text-[10px] text-[#7d939e]">{away.neighborhood}</span>
            </Link>
          </div>

          <div className="flex justify-center items-center flex-wrap gap-4 pt-4 border-t border-[#2a3c44] text-[11px] text-[#8ea4ad]">
            <span className="flex items-center gap-1"><CalendarDays size={13} className="text-mint" />{arabicDate(match.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <span className="flex items-center gap-1"><Clock3 size={13} className="text-mint" />{arabicTime(match.time)}</span>
            <span className="flex items-center gap-1"><MapPin size={13} className="text-gold" />{match.stadium || 'ملعب المنار'}</span>
          </div>
        </div>
      </section>

      {/* التبويبات والمحتوى التفصيلي */}
      <div className="detail-grid">
        <div>
          <div className="panel border border-[#2b3c44] overflow-hidden mb-6">
            <div className="tabs p-2 border-b border-[#2b3c44] bg-[#122127]">
              {[
                ['events', 'أحداث اللقاء'],
                ['info', 'معلومات اللقاء'],
                ['lineup', 'التشكيلة'],
                ['report', 'التقرير النهائي']
              ].map(([key, label]) => (
                <button key={key} className={`tab flex-1 text-center font-bold text-xs py-2.5 ${tab === key ? 'active' : ''}`} onClick={() => setTab(key as any)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="p-4 sm:p-6">
              {/* 1. تبويب الأحداث والـ Timeline */}
              {tab === 'events' && (
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-sm font-bold flex items-center gap-2"><Clock3 size={16} className="text-mint" />تسلسل وقائع المباراة</h2>
                    {canOfficiate && (
                      <button className="btn btn-secondary btn-sm" onClick={() => openForm('event', { matchId: id, teamId: home.id, playerId: data.players.find(p => p.teamId === home.id)?.id, type: 'goal', minute: match.minute || 1 })}>
                        <Plus size={13} />تسجيل حدث
                      </button>
                    )}
                  </div>

                  {events.length > 0 ? (
                    <div className="space-y-6">
                      {/* الشوط الثاني */}
                      {secondHalfEvents.length > 0 && (
                        <div>
                          <div className="flex items-center gap-3 my-3">
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                            <span className="text-[11px] font-bold text-mint bg-[#172a31] px-3 py-1 rounded-full border border-mint/20">الشوط الثاني</span>
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                          </div>
                          <div className="space-y-2.5">
                            {secondHalfEvents.map(renderEvent)}
                          </div>
                        </div>
                      )}

                      {/* الشوط الأول */}
                      {firstHalfEvents.length > 0 && (
                        <div>
                          <div className="flex items-center gap-3 my-3">
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                            <span className="text-[11px] font-bold text-gold bg-[#172a31] px-3 py-1 rounded-full border border-gold/20">الشوط الأول</span>
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                          </div>
                          <div className="space-y-2.5">
                            {firstHalfEvents.map(renderEvent)}
                          </div>
                        </div>
                      )}

                      {/* وقائع عامة أو كشوفات */}
                      {otherEvents.length > 0 && (
                        <div>
                          <div className="flex items-center gap-3 my-3">
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                            <span className="text-[11px] font-bold text-[#8ea4ad] bg-[#172a31] px-3 py-1 rounded-full border border-[#2b3c44]">وقائع إدارية مسجلة</span>
                            <span className="h-px flex-1 bg-[#2b3c44]" />
                          </div>
                          <div className="space-y-2.5">
                            {otherEvents.map(renderEvent)}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyState
                      title={match.status === 'scheduled' ? 'كل الحكاية تبدأ بصافرة الحكم' : 'لم تُسجل أحداث تفصيلية بعد'}
                      description={match.status === 'scheduled' ? 'ستظهر الأهداف والبطاقات هنا فور تسجيلها من إدارة المنصة.' : 'يمكن لمدير المنصة إضافة الهدافين والبطاقات من زر تسجيل حدث.'}
                    />
                  )}
                </div>
              )}

              {/* 2. تبويب معلومات اللقاء المطابق للصورة رقم 2 */}
              {tab === 'info' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      ['البطولة', tournament?.name || 'مباراة ودية'],
                      ['الدور / الجولة', match.round || 'الجولة الرسمية'],
                      ['ملعب اللقاء', match.stadium || 'ملعب ناحية المنار'],
                      ['حكم المباراة (الساحة)', match.referee || 'يُحدد لاحقاً'],
                      ['طاقم التحكيم المساعد', match.refereeNames?.length ? match.refereeNames.join('، ') : 'محدد من لجنة الحكام'],
                      ['مشرف المباراة', match.supervisor || 'غير محدد'],
                      ['رقم كشف المباراة', match.sheetNumber ? `كشف رقم #${match.sheetNumber}` : 'غير مدون'],
                      ['توقيت المباراة', arabicTime(match.time)],
                      ['تاريخ المباراة', arabicDate(match.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
                    ].map(([label, val]) => (
                      <div key={label} className="flex justify-between items-center p-3 rounded-xl bg-[#142329] border border-[#273a42]">
                        <span className="text-xs text-[#8ea4ad]">{label}</span>
                        <strong className="text-xs font-semibold text-white">{val}</strong>
                      </div>
                    ))}
                  </div>

                  {motm && (
                    <div className="p-4 mt-4 rounded-xl border border-gold/40 bg-gold/5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <TeamCrest team={motmTeam || undefined} size={40} />
                        <div>
                          <div className="text-[11px] text-gold font-bold flex items-center gap-1"><Star size={13} />نجم المباراة المعتمد (MOTM)</div>
                          <Link href={`/players/${motm.id}`} className="text-sm font-bold hover:underline text-white block mt-0.5">{motm.name}</Link>
                          <span className="text-[10px] text-[#8ea4ad]">{motmTeam?.name}</span>
                        </div>
                      </div>
                      <span className="badge badge-gold font-black">⭐ 15+ RP</span>
                    </div>
                  )}
                </div>
              )}

              {/* 3. تبويب التشكيلة */}
              {tab === 'lineup' && (
                <div>
                  <div className="flex justify-center gap-3 mb-6">
                    {[home, away].map(t => (
                      <button key={t.id} className={`tab flex items-center gap-2 ${lineupTeam === t.id ? 'active' : ''}`} onClick={() => setLineupTeam(t.id)}>
                        <TeamCrest team={t} size={24} />{t.name}
                      </button>
                    ))}
                  </div>
                  <LineupBuilder key={lineupTeam} matchId={id} teamId={lineupTeam} />
                </div>
              )}

              {/* 4. تبويب التقرير النهائي */}
              {tab === 'report' && (
                <div>
                  <h2 className="panel-title mb-4"><Newspaper size={19} className="mint" />تقرير صافرة النهاية</h2>
                  {match.status !== 'finished' ? (
                    <EmptyState title="التقرير يُكتب بعد المباراة" description="النتيجة والملخص سيظهران هنا بعد نهاية المواجهة." />
                  ) : (
                    <p className="body-copy leading-relaxed">{match.report || 'انتهت المواجهة رسمياً. سيُضاف تقرير المشرف قريباً.'}</p>
                  )}
                  {(isSuper || Boolean(data.me?.permissions?.canEditMatches)) && match.status === 'finished' && (
                    <button className="btn btn-secondary btn-sm mt-5" onClick={() => openForm('score', match)}><Pencil size={14} />تعديل التقرير</button>
                  )}
                </div>
              )}
            </div>
          </div>

          <Comments targetType="match" targetId={id} />
        </div>

        {/* الشريط الجانبي للشاشات الكبيرة */}
        <aside className="space-y-5">
          <div className="panel p-5 border border-[#2b3c44]">
            <h2 className="panel-title mb-4"><Info size={17} className="mint" />نظرة سريعة</h2>
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex justify-between"><dt className="text-[#8ea4ad]">البطولة</dt><dd className="font-semibold">{tournament?.name || 'مباراة ودية'}</dd></div>
              <div className="flex justify-between"><dt className="text-[#8ea4ad]">الملعب</dt><dd className="font-semibold">{match.stadium || 'ملعب المنار'}</dd></div>
              <div className="flex justify-between"><dt className="text-[#8ea4ad]">الحكم</dt><dd className="font-semibold text-gold">{match.referee || 'يُحدد لاحقاً'}</dd></div>
            </dl>
            <div className="mt-4 pt-3 border-t border-[#2b3c44] flex justify-between items-center">
              <ViewCounter type="match" id={id} views={match.views} />
              <button className="text-link !text-[11px]" onClick={() => openExport({ kind: 'match', id })}>احفظ البوستر<Download size={12} /></button>
            </div>
          </div>

          {tournament && tournament.format !== 'cup' && (
            <div className="panel border border-[#2b3c44]">
              <div className="panel-head border-b border-[#2b3c44]"><h3 className="text-xs flex gap-2 items-center font-bold"><Trophy size={15} className="gold" />صورة الصدارة</h3></div>
              <StandingsTable compact tournamentId={tournament.id} limit={5} teamIds={[home.id, away.id]} />
              <div className="p-3 text-center"><FullLink href={`/tournaments/${tournament.id}`}>جدول ترتيب البطولة الكامل</FullLink></div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

export function PlayerDetail({ id }: { id: number }) { return <PlayerProfile id={id} />; }
export function NewsDetail({ id }: { id: number }) {
  const { data, openForm, notify, remove } = useApp(); const article = data.news.find(n => n.id === id)!; const team = data.teams.find(t => t.id === article.teamId); const canEdit = data.me?.role === 'super' || data.me?.role === 'team' && data.me.teamId === article.teamId;
  return <><div className="max-w-4xl mx-auto"><Link href="/news" className="text-link mb-5"><ArrowLeft size={14} className="rotate-180" />العودة إلى الأخبار</Link><div className="flex items-center justify-between mb-4"><span className="badge badge-green">{article.category}</span><ViewCounter type="news" id={id} views={article.views} /></div><h1 className="text-2xl sm:text-3xl leading-[1.9]">{article.title}</h1><p className="muted text-sm leading-8 mt-3">{article.excerpt}</p><div className="flex flex-wrap items-center gap-5 my-5 text-xs muted"><span className="flex items-center gap-2"><CalendarDays size={14} />{arabicDate(article.createdAt.toISOString(), { day: 'numeric', month: 'long', year: 'numeric' })}</span>{team && <Link href={`/teams/${team.id}`} className="flex items-center gap-2"><TeamCrest team={team} size={24} />{team.name}</Link>}<button className="text-link mr-auto" onClick={async () => { try { await copyText(window.location.href); notify('تم نسخ رابط الخبر. شاركه مع الجماهير!'); } catch { notify('تعذّر نسخ الرابط، انسخه من شريط العنوان', true); } }}><Share2 size={14} />مشاركة الخبر</button>{canEdit && <><button className="icon-btn" aria-label="تعديل الخبر" onClick={() => openForm('news', article)}><Pencil size={15} /></button><button className="icon-btn" aria-label="حذف الخبر" onClick={() => remove('news.delete', id, 'هل تريد حذف هذا الخبر وتعليقاته؟')}><Trash2 size={15} /></button></>}</div><img src={article.image} alt={article.title} className="w-full max-h-[440px] object-cover rounded-xl border border-slate-600/40" /><article className="panel p-6 sm:p-8 mt-6"><p className="body-copy !text-[15px] !leading-[2.5]">{article.body}</p><div className="mt-8 pt-5 border-t border-slate-600/30 flex items-center gap-3"><img src="/icon.svg" alt="منصة كرة المنار" width={32} height={36} /><div><strong className="text-xs">تحرير منصة كرة المنار</strong><p className="text-[10px] muted mt-1">من المنار، نروي حكاية الكرة الشعبية.</p></div></div></article><Comments targetType="news" targetId={id} /><div className="mt-8"><div className="section-head"><h2>اقرأ أيضاً</h2><FullLink href="/news">كل الحكايات</FullLink></div><div className="news-grid">{data.news.filter(n => n.id !== id).slice(0, 2).map(n => <NewsCard key={n.id} article={n} />)}</div></div></div></>;
}
