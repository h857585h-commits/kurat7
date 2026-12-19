import { Link } from '@tanstack/react-router';
import { ArrowLeft, Check, Download, Goal, History, Link2, Pencil, Plus, ShieldCheck, Shirt, Trash2, Trophy, UserRound, Award, Flame, Calendar } from 'lucide-react';
import { useState } from 'react';
import { useApp } from './context';
import { DigitalPlayerCard } from './player-card';
import { TeamCrest } from './ui';
import { playerRp } from '@/lib/rp';
import { recentPlayerMatches, rpProgress } from '@/lib/player-card';
import { arabicDate, positionLabels } from '@/lib/stats';
import { copyText } from '@/lib/utils';
import { PlayerAffiliations } from './player-affiliations';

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
  const canEdit = data.me?.role === 'super' || (data.me?.role === 'team' && data.me.teamId === player.teamId);

  // حساب إحصاءات الموسم للاعب
  const playerEvents = data.events.filter(e => e.playerId === id || e.assistId === id);
  const goalsCount = playerEvents.filter(e => e.type === 'goal' && e.playerId === id).length;
  const assistsCount = playerEvents.filter(e => e.type === 'goal' && e.assistId === id).length;
  const yellowCards = playerEvents.filter(e => e.type === 'yellow' && e.playerId === id).length;
  const redCards = playerEvents.filter(e => e.type === 'red' && e.playerId === id).length;
  const motmCount = data.matches.filter(m => m.motmPlayerId === id).length;

  async function copyLink() {
    try {
      await copyText(window.location.href);
      setCopied(true);
      notify('تم نسخ رابط ملف اللاعب');
    } catch {
      notify('تعذّر النسخ؛ يمكنك نسخ الرابط من شريط العنوان', true);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* الرأس الرياضي الحديث */}
      <div className="panel p-6 relative overflow-hidden bg-gradient-to-br from-[#12231e] via-[#101c23] to-[#152a22] border border-[#2a4539]/60 shadow-xl">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-right">
            <div className="relative">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-800 border-2 border-mint/40 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.4)] flex items-center justify-center">
                {player.photo ? (
                  <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                ) : (
                  <UserRound size={48} className="text-slate-500" />
                )}
              </div>
              <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-lg bg-mint text-slate-950 font-black flex items-center justify-center text-xs shadow-md">
                {player.number || '—'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-mint/15 text-mint border border-mint/30">
                  {positionLabels[player.position] || 'لاعب'}
                </span>
                {stats.rp > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold/15 text-gold border border-gold/30 flex items-center gap-1">
                    <Trophy size={11} /> التصنيف #{stats.rank}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">{player.name}</h1>
              <div className="flex items-center justify-center sm:justify-start gap-3 text-xs text-slate-300">
                {team ? (
                  <Link to="/teams/$id" params={{ id: String(team.id) }} className="flex items-center gap-1.5 hover:text-mint transition">
                    <TeamCrest team={team} size={20} />
                    <span className="font-bold">{team.name}</span>
                  </Link>
                ) : (
                  <span className="text-slate-400">لاعب حر</span>
                )}
                {player.age > 0 && <span>• {player.age} سنة</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => openExport({ kind: 'player', id })}>
              <Download size={14} />تصدير البطاقة
            </button>
            <button className="btn btn-secondary btn-sm" onClick={copyLink}>
              {copied ? <Check size={14} /> : <Link2 size={14} />}
              {copied ? 'تم النسخ' : 'نسخ الرابط'}
            </button>
            {canEdit && (
              <button className="icon-btn !w-9 !h-9" onClick={() => openForm('player', player)} title="تعديل اللاعب">
                <Pencil size={15} />
              </button>
            )}
          </div>
        </div>

        {/* شبكة الأرقام السريعة بنمط SofaScore */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 mt-6 pt-5 border-t border-slate-700/40 text-center">
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-mint font-mono">{goalsCount}</span>
            <span className="text-[10px] text-slate-400">أهداف مسجّلة</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-white font-mono">{assistsCount}</span>
            <span className="text-[10px] text-slate-400">صناعة أهداف</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-gold font-mono">{stats.rp}</span>
            <span className="text-[10px] text-slate-400">نقاط RP</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-white font-mono">{matches.length}</span>
            <span className="text-[10px] text-slate-400">مباريات لعبها</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-amber-400 font-mono">{yellowCards}</span>
            <span className="text-[10px] text-slate-400">بطاقات صفراء</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="block text-xl font-black text-purple-400 font-mono">{motmCount}</span>
            <span className="text-[10px] text-slate-400">رجل المباراة</span>
          </div>
        </div>
      </div>

      {/* الرتبة والتصنيف العام */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <DigitalPlayerCard player={player} team={team} stats={stats} />
        </div>

        <div className="md:col-span-2 space-y-6">
          {!!player.achievements?.length && <section className="panel p-5"><h2 className="text-sm font-black text-white mb-3">إنجازات اللاعب</h2><ul className="space-y-2 text-xs text-slate-300">{player.achievements.map((achievement, index) => <li key={`${index}-${achievement}`}>• {achievement}</li>)}</ul></section>}
          <section className="panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Flame size={17} className="text-gold" />سباق نجوم المنار (RP)
              </h2>
              <span className="badge badge-gold">{stats.tier.label}</span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center py-1">
              <div>
                <strong className="block text-2xl font-black text-white font-mono">#{stats.rank}</strong>
                <span className="text-[10px] text-slate-400">الترتيب العام</span>
              </div>
              <div>
                <strong className="block text-2xl font-black text-mint font-mono">{stats.rp}</strong>
                <span className="text-[10px] text-slate-400">إجمالي النقاط</span>
              </div>
              <div>
                <strong className="block text-2xl font-black text-gold font-mono">{progress.percent}%</strong>
                <span className="text-[10px] text-slate-400">التقدم للرتبة</span>
              </div>
            </div>
            <div className="rp-progress" role="progressbar" aria-valuenow={Math.round(progress.percent)}>
              <span style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {progress.target === null
                ? 'وصل اللاعب إلى الفئة الذهبية الأعلى!'
                : `متبقي ${progress.remaining} نقطة للانتقال إلى رتبة «${progress.nextLabel}».`}
            </p>
          </section>

          {/* آخر المشاركات والبصمات */}
          <section className="panel p-5 space-y-4">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Calendar size={17} className="text-mint" />سجل آخر المباريات المنتهية
            </h2>
            <div className="space-y-2.5">
              {matches.length ? (
                matches.map(match => {
                  const events = data.events.filter(e => e.matchId === match.id && (e.playerId === id || e.assistId === id));
                  const home = data.teams.find(t => t.id === match.homeId);
                  const away = data.teams.find(t => t.id === match.awayId);
                  return (
                    <Link
                      key={match.id}
                      to="/matches/$id"
                      params={{ id: String(match.id) }}
                      className="block p-3 rounded-xl bg-slate-900/50 hover:bg-slate-800/80 border border-slate-800/80 transition"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-400">{arabicDate(match.date)} · {match.round}</span>
                        <ArrowLeft size={14} className="text-mint" />
                      </div>
                      <div className="flex items-center justify-between font-bold text-sm">
                        <span>{home?.name}</span>
                        <span className="font-mono text-mint px-2 py-0.5 rounded bg-mint/10">
                          {match.homeScore} — {match.awayScore}
                        </span>
                        <span>{away?.name}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-slate-800/60">
                        {events.map(e => (
                          <span key={e.id} className="badge badge-muted !text-[9px]">
                            {e.type === 'goal' ? '⚽ هدف' : e.type === 'yellow' ? '🟨 إنذار' : e.type === 'red' ? '🟥 طرد' : 'بديل'} {e.minute}′
                          </span>
                        ))}
                        {match.motmPlayerId === id && <span className="badge badge-gold !text-[9px]">⭐ رجل المباراة</span>}
                        {!events.length && <span className="text-[10px] text-slate-500">مشاركة أساسية بالتشكيلة</span>}
                      </div>
                    </Link>
                  );
                })
              ) : (
                <p className="text-center text-xs text-slate-500 py-6">لا توجد مشاركات مسجّلة في مباريات منتهية حتى الآن.</p>
              )}
            </div>
          </section>

          <PlayerAffiliations playerId={id} primaryTeamId={player.teamId} />

          {/* محطات المسيرة */}
          <section className="panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <History size={16} className="text-gold" />محطات المسيرة الكروية
              </h2>
              {canEdit && (
                <button className="btn btn-ghost btn-sm text-xs" onClick={() => openForm('career', { playerId: id })}>
                  <Plus size={13} />إضافة نادٍ
                </button>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-900/40 border border-slate-800">
                <TeamCrest team={team} size={32} />
                <div className="flex-1 text-xs">
                  <h3 className="font-bold text-white">{team?.name || 'لاعب حر'}</h3>
                  <span className="text-[10px] text-mint">الفريق الحالي المسجّل فيه</span>
                </div>
              </div>
              {careers.map(c => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/20 border border-slate-800/60 text-xs">
                  <div>
                    <h3 className="font-bold text-slate-200">{c.teamName}</h3>
                    <p className="text-[10px] text-slate-400">{c.fromYear} – {c.toYear || 'الآن'}</p>
                  </div>
                  {canEdit && (
                    <button className="icon-btn !w-7 !h-7 text-slate-500 hover:text-red-400" onClick={() => remove('career.delete', c.id, 'حذف هذه المحطة؟')}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
