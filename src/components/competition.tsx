'use client';
import { useState } from 'react';
import Link from '@/lib/next-shims/link';
import {
  Trophy, Download, Plus, CalendarDays, ArrowLeft, Sparkles, Pencil, Goal, ShieldCheck,
  Square, Medal, ListOrdered, GitBranch, Info, Flame, BarChart3, Activity, Flag
} from 'lucide-react';
import { useApp } from './context';
import { PageHeading, TeamCrest, EmptyState, Modal, Spinner } from './ui';
import { StandingsTable, MatchRow, PlayerTable } from './cards';
import { arabicDate, playerStats, calculateTable } from '@/lib/stats';
import type { Match } from '@/lib/data';
import { roundByes } from '@/lib/fahud-fixtures';
import { playerRp } from '@/lib/rp';

export function StandingsView() {
  const { data, openExport } = useApp();
  const options = data.tournaments.filter(t => t.format !== 'cup' && t.status !== 'archived');
  const [tournamentId, setTournamentId] = useState<number | undefined>(options[0]?.id);
  const [group, setGroup] = useState('');
  const t = data.tournaments.find(t => t.id === Number(tournamentId));
  const groups = [...new Set(data.matches.filter(m => m.tournamentId === t?.id && m.group).map(m => m.group))];
  const lastFinished = data.matches
    .filter(m => m.status === 'finished' && m.tournamentId === t?.id)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  return (
    <>
      <PageHeading
        eyebrow="كل نقطة وراءها معركة"
        title="جدول الترتيب"
        description="النقاط، الأهداف، وفارق الأداء. صورة المنافسة كما هي في الملعب."
      >
        <button
          className="btn btn-primary"
          onClick={() => openExport({ kind: 'table', id: t?.id, group: group || undefined })}
        >
          <Download size={16} />حفظ الجدول كصورة
        </button>
      </PageHeading>

      <div className="data-toolbar">
        <div className="flex gap-3 flex-wrap">
          <select
            className="input !w-auto !min-w-56"
            value={tournamentId}
            onChange={e => {
              setTournamentId(Number(e.target.value));
              setGroup('');
            }}
            aria-label="اختر البطولة"
          >
            {options.map(t => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.season}
              </option>
            ))}
          </select>
          {groups.length > 0 && (
            <select
              className="input !w-auto"
              value={group}
              onChange={e => setGroup(e.target.value)}
              aria-label="اختر المجموعة"
            >
              <option value="">كل المجموعات</option>
              {groups.map(g => (
                <option key={g}>{g}</option>
              ))}
            </select>
          )}
        </div>
        <span className="text-[11px] muted flex items-center gap-2">
          <span className="live-dot mint !w-1 !h-1" />يتحدث تلقائياً بعد اعتماد النتائج
        </span>
      </div>

      {t?.format === 'groups' && !group ? (
        <div className="grid lg:grid-cols-2 gap-5">
          {groups.map(g => (
            <div className="panel" key={g}>
              <div className="panel-head">
                <h2 className="panel-title">
                  <Trophy size={17} className="gold" />{g}
                </h2>
                <button
                  className="icon-btn"
                  aria-label={`تصدير ${g}`}
                  onClick={() => openExport({ kind: 'table', id: t.id, group: g })}
                >
                  <Download size={15} />
                </button>
              </div>
              <StandingsTable tournamentId={t.id} group={g} compact />
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">
              <Trophy size={20} className="gold" />{t?.name || 'دوري الأحياء'}
              {group && <span className="badge badge-gold">{group}</span>}
            </h2>
            <span className="badge badge-muted">{t?.season || 'الموسم الحالي'}</span>
          </div>
          <StandingsTable tournamentId={t?.id} group={group || undefined} />
          <div className="p-5 border-t border-slate-600/30 flex flex-wrap justify-between gap-3 text-[11px] muted">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 bg-mint rounded-sm" />مراكز الصدارة
            </span>
            <span>الفوز 3 نقاط · التعادل نقطة · الخسارة صفر</span>
            <span>الترتيب: النقاط، فارق الأهداف، ثم الأهداف المسجلة</span>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mt-5 text-[11px] muted">
        <Info size={14} />
        {lastFinished
          ? `آخر نتيجة معتمدة: ${arabicDate(lastFinished.date)}`
          : 'لم تُعتمد نتائج في هذه البطولة بعد.'}
        <Link href={t ? `/tournaments/${t.id}` : '/tournaments'} className="text-link mr-auto">
          كل تفاصيل البطولة<ArrowLeft size={13} />
        </Link>
      </div>
    </>
  );
}

const tierClass: Record<string, string> = { gold: 'badge-gold', silver: 'badge-muted', bronze: 'badge-green' };

function RpBoard({ tournamentId }: { tournamentId?: number }) {
  const { data } = useApp();
  const rows = playerRp(data, tournamentId).filter(r => r.rp !== 0 || r.played > 0).slice(0, 50);

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">
          <Medal size={18} className="gold" />ترتيب نقاط اللاعبين RP
        </h2>
        <span className="text-[10px] muted">من المباريات المكتملة فقط</span>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table className="standings-table">
            <thead>
              <tr>
                <th>#</th>
                <th className="!text-right">اللاعب</th>
                <th>الفريق</th>
                <th>الرتبة</th>
                <th>لعب</th>
                <th className="mint">RP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td className={r.rank === 1 ? 'gold' : 'muted'}>{r.rank}</td>
                  <td>
                    <Link className="team-cell" href={`/players/${r.id}`}>
                      <span className="avatar !w-8 !h-8 !text-xs">{r.name.slice(0, 1)}</span>
                      <span>{r.name}</span>
                    </Link>
                  </td>
                  <td className="muted">{data.teams.find(t => t.id === r.teamId)?.name || 'لاعب حر'}</td>
                  <td>
                    <span className={`badge ${tierClass[r.tier.id]}`}>{r.tier.label}</span>
                    {r.star && (
                      <span className="badge badge-gold mr-1">
                        <Sparkles size={11} />نجم المنار
                      </span>
                    )}
                  </td>
                  <td className="muted">{r.played}</td>
                  <td>
                    <strong className="mint text-base">{r.rp}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <Medal size={30} />
          <p>تظهر نقاط RP بعد اعتماد نتائج المباريات.</p>
        </div>
      )}
      <p className="text-[11px] muted p-5 border-t border-slate-600/30 leading-7">
        مشاركة +5 · هدف +10 (مدافع أو حارس +15) · صناعة +7 · رجل المباراة +15 · شباك نظيفة +10 · فوز +5 · صفراء −3 · حمراء −8 · هدف بالخطأ −5. الرتب: برونزي حتى 50، فضي حتى 150، ذهبي فوق 150، وأول 10 «نجم المنار».
      </p>
    </div>
  );
}

export function TournamentStatsOverview({ tournamentId }: { tournamentId?: number }) {
  const { data } = useApp();
  const allMatches = data.matches.filter(m => !tournamentId || m.tournamentId === tournamentId);
  const finished = allMatches.filter(m => m.status === 'finished');
  const finishedIds = new Set(finished.map(m => m.id));

  // أهداف وبطاقات
  const totalGoals = finished.reduce((sum, m) => sum + m.homeScore + m.awayScore, 0);
  const goalsPerMatch = finished.length ? (totalGoals / finished.length).toFixed(2) : '0.00';
  const yellowCards = data.events.filter(e => e.type === 'yellow' && finishedIds.has(e.matchId)).length;
  const redCards = data.events.filter(e => e.type === 'red' && finishedIds.has(e.matchId)).length;

  // شباك نظيفة
  const cleanSheetsMatches = finished.filter(m => m.homeScore === 0 || m.awayScore === 0).length;

  // فرق البطولة
  const tourney = tournamentId ? data.tournaments.find(t => t.id === tournamentId) : null;
  const participatingTeams = tourney
    ? data.teams.filter(t => tourney.teamIds.includes(t.id))
    : data.teams.filter(t => t.approved);

  const tableRows = calculateTable(data.matches, participatingTeams, tournamentId);
  const playedRows = tableRows.filter(r => r.played > 0);

  // الأقوى هجوماً ودفاعاً
  const bestAttack = [...playedRows].sort((a, b) => b.gf - a.gf || (b.gf / (b.played || 1)) - (a.gf / (a.played || 1)))[0];
  const bestDefense = [...playedRows].sort((a, b) => a.ga - b.ga || (a.ga / (a.played || 1)) - (b.ga / (b.played || 1)))[0];

  // شباك نظيفة لكل فريق
  const teamCleanSheets = playedRows.map(r => {
    const cs = finished.filter(m => (m.homeId === r.teamId && m.awayScore === 0) || (m.awayId === r.teamId && m.homeScore === 0)).length;
    return { teamId: r.teamId, cleanSheets: cs };
  }).sort((a, b) => b.cleanSheets - a.cleanSheets);
  const topCleanSheetTeam = teamCleanSheets[0];

  // أكبر فوز
  const biggestWin = finished.reduce<{ match: Match; diff: number; winnerId: number } | null>((best, match) => {
    const diff = Math.abs(match.homeScore - match.awayScore);
    if (diff === 0 || (best && diff <= best.diff)) return best;
    return {
      match,
      diff,
      winnerId: match.homeScore > match.awayScore ? match.homeId : match.awayId,
    };
  }, null);

  // اللعب النظيف (أقل بطاقات)
  const teamCards = playedRows.map(r => {
    const teamEvents = data.events.filter(e => e.teamId === r.teamId && finishedIds.has(e.matchId));
    const yellow = teamEvents.filter(e => e.type === 'yellow').length;
    const red = teamEvents.filter(e => e.type === 'red').length;
    const points = yellow * 1 + red * 3;
    return { teamId: r.teamId, yellow, red, points, played: r.played, avg: points / (r.played || 1) };
  }).sort((a, b) => a.avg - b.avg);
  const fairPlayTeam = teamCards[0];

  // هداف البطولة
  const pStats = playerStats(data, tournamentId);
  const topScorer = [...pStats].sort((a, b) => b.goals - a.goals || b.played - a.played)[0];

  const bestAttackTeam = bestAttack ? data.teams.find(t => t.id === bestAttack.teamId) : null;
  const bestDefenseTeam = bestDefense ? data.teams.find(t => t.id === bestDefense.teamId) : null;
  const csTeam = topCleanSheetTeam ? data.teams.find(t => t.id === topCleanSheetTeam.teamId) : null;
  const fairTeam = fairPlayTeam ? data.teams.find(t => t.id === fairPlayTeam.teamId) : null;
  const biggestWinTeam = biggestWin ? data.teams.find(t => t.id === biggestWin.winnerId) : null;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. أرقام ومؤشرات البطولة العامة */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="panel p-5 flex flex-col justify-between border-mint/20 bg-gradient-to-br from-[#12281f] to-[#0c1b15]">
          <div className="flex items-center justify-between mb-3 text-xs muted">
            <span>المواجهات المكتملة</span>
            <Activity size={16} className="mint" />
          </div>
          <div>
            <strong className="text-3xl font-black text-slate-100 num">{finished.length}</strong>
            <span className="text-xs muted mr-2">من أصل {allMatches.length}</span>
          </div>
          <div className="mt-3 text-[10px] text-mint font-medium">
            {allMatches.length ? Math.round((finished.length / allMatches.length) * 100) : 0}% نسبة الاكتمال
          </div>
        </div>

        <div className="panel p-5 flex flex-col justify-between border-gold/20 bg-gradient-to-br from-[#232b1a] to-[#12190e]">
          <div className="flex items-center justify-between mb-3 text-xs muted">
            <span>إجمالي الأهداف</span>
            <Goal size={16} className="gold" />
          </div>
          <div>
            <strong className="text-3xl font-black text-gold num">{totalGoals}</strong>
            <span className="text-xs muted mr-2">هدفاً مسجلاً</span>
          </div>
          <div className="mt-3 text-[10px] gold font-medium">
            معدل {goalsPerMatch} هدف لكل مواجهة
          </div>
        </div>

        <div className="panel p-5 flex flex-col justify-between border-slate-600/30 bg-[#122027]">
          <div className="flex items-center justify-between mb-3 text-xs muted">
            <span>الشباك النظيفة</span>
            <ShieldCheck size={16} className="mint" />
          </div>
          <div>
            <strong className="text-3xl font-black text-slate-100 num">{cleanSheetsMatches}</strong>
            <span className="text-xs muted mr-2">مباراة</span>
          </div>
          <div className="mt-3 text-[10px] text-mint font-medium">
            شباك نظيفة في {finished.length ? Math.round((cleanSheetsMatches / finished.length) * 100) : 0}% من المباريات
          </div>
        </div>

        <div className="panel p-5 flex flex-col justify-between border-red-500/20 bg-gradient-to-br from-[#261617] to-[#180f10]">
          <div className="flex items-center justify-between mb-3 text-xs muted">
            <span>إجمالي البطاقات</span>
            <Square size={15} className="text-red-400" />
          </div>
          <div>
            <strong className="text-3xl font-black text-red-300 num">{yellowCards + redCards}</strong>
            <span className="text-xs muted mr-2">بطاقة ملونة</span>
          </div>
          <div className="mt-3 text-[10px] text-red-300 flex items-center gap-2">
            <span className="gold font-bold">{yellowCards} صفراء</span>
            <span>·</span>
            <span className="text-red-400 font-bold">{redCards} حمراء</span>
          </div>
        </div>
      </div>

      {/* 2. سجلات وأرقام قياسية للأندية */}
      <div className="panel p-6">
        <div className="panel-head mb-5">
          <h2 className="panel-title flex items-center gap-2 text-base">
            <Flame size={18} className="gold" />
            سجلات وأرقام الأندية القياسية
          </h2>
          <span className="text-[11px] muted">تعتمد على المباريات المكتملة والمعتمدة</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* أقوى هجوم */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <TeamCrest team={bestAttackTeam || undefined} size={46} />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">الأقوى هجوماً 🔥</span>
              <Link href={bestAttackTeam ? `/teams/${bestAttackTeam.id}` : '#'} className="font-bold text-sm truncate hover:text-mint block">
                {bestAttackTeam?.name || '—'}
              </Link>
              <div className="text-xs text-mint font-semibold mt-1">
                {bestAttack?.gf || 0} أهداف <span className="text-[10px] text-slate-400 font-normal">({bestAttack?.played ? (bestAttack.gf / bestAttack.played).toFixed(1) : 0} / لقاء)</span>
              </div>
            </div>
          </div>

          {/* أقوى دفاع */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <TeamCrest team={bestDefenseTeam || undefined} size={46} />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">الأقوى دفاعاً 🛡️</span>
              <Link href={bestDefenseTeam ? `/teams/${bestDefenseTeam.id}` : '#'} className="font-bold text-sm truncate hover:text-mint block">
                {bestDefenseTeam?.name || '—'}
              </Link>
              <div className="text-xs text-mint font-semibold mt-1">
                استقبل {bestDefense?.ga || 0} فقط <span className="text-[10px] text-slate-400 font-normal">({bestDefense?.played ? (bestDefense.ga / bestDefense.played).toFixed(1) : 0} / لقاء)</span>
              </div>
            </div>
          </div>

          {/* الأكثر شباكاً نظيفة */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <TeamCrest team={csTeam || undefined} size={46} />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">الأكثر شباكاً نظيفة 🧤</span>
              <Link href={csTeam ? `/teams/${csTeam.id}` : '#'} className="font-bold text-sm truncate hover:text-mint block">
                {csTeam?.name || '—'}
              </Link>
              <div className="text-xs gold font-semibold mt-1">
                {topCleanSheetTeam?.cleanSheets || 0} شباك نظيفة
              </div>
            </div>
          </div>

          {/* أكبر فوز */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <TeamCrest team={biggestWinTeam || undefined} size={46} />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">أعلى نتيجة فوز ⚡</span>
              {biggestWin ? (
                <>
                  <Link href={`/matches/${biggestWin.match.id}`} className="font-bold text-sm truncate hover:text-mint block">
                    {data.teams.find(t => t.id === biggestWin?.match.homeId)?.name} {biggestWin.match.homeScore} : {biggestWin.match.awayScore} {data.teams.find(t => t.id === biggestWin?.match.awayId)?.name}
                  </Link>
                  <div className="text-xs gold font-semibold mt-1">
                    فارق {biggestWin.diff} أهداف
                  </div>
                </>
              ) : (
                <span className="text-xs muted">لم تسجل نتائج بعد</span>
              )}
            </div>
          </div>

          {/* اللعب النظيف */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <TeamCrest team={fairTeam || undefined} size={46} />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">جائزة اللعب النظيف 🕊️</span>
              <Link href={fairTeam ? `/teams/${fairTeam.id}` : '#'} className="font-bold text-sm truncate hover:text-mint block">
                {fairTeam?.name || '—'}
              </Link>
              <div className="text-xs text-mint font-semibold mt-1">
                {fairPlayTeam?.yellow || 0} صفراء · {fairPlayTeam?.red || 0} حمراء
              </div>
            </div>
          </div>

          {/* معدل التسجيل والتهديف */}
          <div className="p-4 rounded-xl bg-[#16272e] border border-slate-700/50 flex items-center gap-4">
            <div className="w-11 h-11 rounded-lg bg-gold/10 text-gold flex items-center justify-center font-black">
              ⚽
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] muted block mb-1">غزارة الأهداف</span>
              <span className="font-bold text-sm block text-slate-200">
                {goalsPerMatch} هدفاً / مباراة
              </span>
              <span className="text-[11px] muted block mt-0.5">
                معدل هجومي يعكس حماس المباريات
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. نجوم البطولة الفردية */}
      <div className="grid grid-cols-1 gap-4">
        {topScorer && topScorer.goals > 0 && (
          <div className="panel p-5 bg-gradient-to-l from-[#193229] to-[#121f24] border-mint/30 flex items-center gap-5">
            <div className="avatar !w-16 !h-16 !text-2xl !bg-mint/10 !text-mint !border-mint/30">
              {topScorer.name.slice(0, 1)}
            </div>
            <div className="flex-1 min-w-0">
              <span className="badge badge-mint text-[10px] mb-1">
                <Goal size={11} className="ml-1 inline" />هداف البطولة الأول
              </span>
              <Link href={`/players/${topScorer.id}`}>
                <h3 className="text-lg font-bold hover:text-mint truncate">{topScorer.name}</h3>
              </Link>
              <span className="text-xs muted block mt-1">
                {data.teams.find(t => t.id === topScorer.teamId)?.name}
              </span>
            </div>
            <div className="text-center px-4 border-r border-slate-700/50">
              <strong className="block text-4xl font-black mint num">{topScorer.goals}</strong>
              <span className="text-[10px] muted">أهداف</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StatisticsView() {
  const { data } = useApp();
  const [mode, setMode] = useState('overview');
  const [tournamentId, setTournamentId] = useState('all');

  const selectedTourneyId = tournamentId === 'all' ? undefined : Number(tournamentId);
  const stats = playerStats(data, selectedTourneyId);
  const sorted = [...stats].sort((a, b) => Number(b[mode as keyof typeof b]) - Number(a[mode as keyof typeof a]));
  const leader = sorted[0];
  const team = data.teams.find(t => t.id === leader?.teamId);

  const tabs = [
    { id: 'overview', label: 'ملخص وسجلات البطولة', icon: BarChart3 },
    { id: 'rp', label: 'ترتيب RP', icon: Medal },
    { id: 'goals', label: 'الهدافون', icon: Goal },
    { id: 'cleanSheets', label: 'الشباك النظيفة', icon: ShieldCheck },
    { id: 'yellow', label: 'البطاقات الصفراء', icon: Square },
    { id: 'red', label: 'البطاقات الحمراء', icon: Square },
    { id: 'referees', label: 'ترتيب الحكام الأكثر مشاركة', icon: Flag },
  ];

  return (
    <>
      <PageHeading
        eyebrow="الأرقام تحكي حكاية الميدان"
        title="أبطال وإحصاءات البطولة"
        description="سجلات الفرق، قائمة الهدافين، صلابة الدفاع، ونقاط تصنيف RP."
      />

      <div className="data-toolbar">
        <div className="tabs overflow-x-auto scrollbar-none">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`tab flex items-center gap-2 whitespace-nowrap ${mode === tab.id ? 'active' : ''}`}
              onClick={() => setMode(tab.id)}
            >
              <tab.icon
                size={14}
                className={
                  tab.id === 'yellow'
                    ? 'gold'
                    : tab.id === 'red'
                    ? 'text-red-400'
                    : tab.id === 'overview'
                    ? 'mint'
                    : ''
                }
              />
              {tab.label}
            </button>
          ))}
        </div>
        <select
          className="input !w-auto"
          value={tournamentId}
          onChange={e => setTournamentId(e.target.value)}
          aria-label="إحصاءات البطولة"
        >
          <option value="all">كل البطولات</option>
          {data.tournaments.map(t => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {mode === 'overview' ? (
        <TournamentStatsOverview tournamentId={selectedTourneyId} />
      ) : mode === 'rp' ? (
        <RpBoard tournamentId={selectedTourneyId} />
      ) : mode === 'referees' ? (
        <RefereeStatsView tournamentId={selectedTourneyId} />
      ) : (
        <>
          {leader && Number(leader[mode as keyof typeof leader]) > 0 && (
            <div className="panel p-6 mb-6 flex flex-wrap items-center gap-6 bg-gradient-to-l from-[#20392e] to-[#19272e]">
              <div className="avatar !w-20 !h-20 !text-3xl !border-gold/40 !bg-gold/10 !text-gold">
                {leader.name.slice(0, 1)}
              </div>
              <div className="flex-1">
                <span className="badge badge-gold mb-2">
                  <Medal size={12} />
                  {tabs.find(t => t.id === mode)?.label} · المركز الأول
                </span>
                <Link href={`/players/${leader.id}`}>
                  <h2 className="text-2xl hover:text-mint">{leader.name}</h2>
                </Link>
                <span className="flex items-center gap-2 text-xs muted mt-2">
                  <TeamCrest team={team} size={23} />
                  {team?.name}
                </span>
              </div>
              <div className="text-center px-8">
                <strong className="block text-5xl font-black mint num">
                  {String(leader[mode as keyof typeof leader])}
                </strong>
                <span className="text-xs muted">{tabs.find(t => t.id === mode)?.label}</span>
              </div>
            </div>
          )}

          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">
                <ListOrdered size={18} className="mint" />
                ترتيب {tabs.find(t => t.id === mode)?.label}
              </h2>
              <span className="text-[10px] muted">من المباريات المكتملة فقط</span>
            </div>
            <PlayerTable players={stats} mode={mode} limit={25} />
          </div>
        </>
      )}

      <p className="text-[11px] muted mt-4 flex items-center gap-2">
        <Info size={14} />
        تُحتسب الإحصاءات والأرقام القياسية تلقائياً من تقارير المباريات المكتملة والمعتمدة.
      </p>
    </>
  );
}

function BracketMatch({ match, pending, pendingLabels }: { match: Match; pending: boolean; pendingLabels?: string[] }) {
  const { data } = useApp();
  const home = data.teams.find(t => t.id === match.homeId);
  const away = data.teams.find(t => t.id === match.awayId);
  const bye = match.homeId === match.awayId;
  const winner =
    match.homeScore > match.awayScore
      ? match.homeId
      : match.awayScore > match.homeScore
      ? match.awayId
      : (match.penaltyHome || 0) > (match.penaltyAway || 0)
      ? match.homeId
      : match.awayId;

  return (
    <Link href={`/matches/${match.id}`} className="bracket-match hover:border-mint/60 transition-colors">
      <div className="text-[9px] muted flex justify-between mb-2">
        <span>{pending ? 'بانتظار نتائج المجموعات' : arabicDate(match.date)}</span>
        <span>{match.status === 'finished' ? 'انتهت' : match.status === 'live' ? 'مباشر' : 'لم تبدأ'}</span>
      </div>
      {[home, away].map((t, i) => (
        <div key={i} className={`bracket-team ${match.status === 'finished' && winner === t?.id ? 'mint' : ''}`}>
          <TeamCrest team={pending ? undefined : t} size={26} />
          <span>{pending ? pendingLabels?.[i] : t?.name}</span>
          <strong>{match.status === 'scheduled' || pending ? '–' : i === 0 ? match.homeScore : match.awayScore}</strong>
        </div>
      ))}
      {bye && <div className="text-[9px] gold mt-2">تأهل مباشر إلى الدور التالي</div>}
      {match.penaltyHome !== null && match.status === 'finished' && (
        <div className="text-[9px] muted mt-2 text-center">
          ركلات الترجيح: {match.penaltyAway} - {match.penaltyHome}
        </div>
      )}
    </Link>
  );
}

export function TournamentDetail({ id }: { id: number }) {
  const { data, openForm, openExport, act } = useApp();
  const t = data.tournaments.find(t => t.id === id)!;
  const [tab, setTab] = useState(t.format === 'cup' ? 'bracket' : t.format === 'groups' ? 'groups' : 'table');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const matches = data.matches
    .filter(m => m.tournamentId === id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const groups = [...new Set(matches.filter(m => m.group).map(m => m.group))];
  const stages = ['round32', 'round16', 'quarter', 'semi', 'final'].filter(stage => matches.some(m => m.stage === stage));
  const groupPending = matches.some(m => m.stage === 'group' && m.status !== 'finished');
  const final = matches.find(m => m.stage === 'final' && m.status === 'finished');
  const champion = final
    ? data.teams.find(
        team =>
          team.id ===
          (final.homeScore > final.awayScore
            ? final.homeId
            : final.awayScore > final.homeScore
            ? final.awayId
            : (final.penaltyHome || 0) > (final.penaltyAway || 0)
            ? final.homeId
            : final.awayId)
      )
    : null;

  return (
    <>
      <PageHeading
        eyebrow={`موسم ${t.season} · ${
          t.format === 'league'
            ? 'دوري الأحياء'
            : t.format === 'groups'
            ? 'دوري المجموعات'
            : 'كأس خروج المغلوب'
        }`}
        title={t.name}
        description={t.description}
      >
        <div className="flex gap-2">
          <button
            className="btn btn-primary"
            onClick={() =>
              openExport(
                t.format === 'cup'
                  ? { kind: 'match', id: matches.find(m => m.stage === 'final')?.id || matches[0]?.id }
                  : { kind: 'table', id }
              )
            }
          >
            <Download size={15} />تصدير {t.format === 'cup' ? 'البوستر' : 'الجدول'}
          </button>
          {data.me?.role === 'super' && (
            <button
              className="icon-btn !h-10 !w-10"
              title="تعديل البطولة"
              aria-label="تعديل البطولة"
              onClick={() => openForm('tournament', t)}
            >
              <Pencil size={16} />
            </button>
          )}
        </div>
      </PageHeading>

      {t.status === 'archived' && (
        <div className="panel p-4 mb-5 flex items-center gap-3 border-gold/30 bg-gold/5">
          <Trophy size={20} className="gold" />
          <p className="text-xs">
            هذه البطولة من أرشيف {t.seasonLabel || t.season} — سجلّها محفوظ، ومواجهاتها ومقرراتها للذكرى.
          </p>
          <Link href="/archive" className="text-link !text-[10px] mr-auto">
            غرفة الألقاب<ArrowLeft size={12} />
          </Link>
        </div>
      )}

      {t.sourceTournamentId ? (() => {
        const source = data.tournaments.find(x => x.id === t.sourceTournamentId);
        const sourcePlayed = data.matches.some(m => m.tournamentId === source?.id && m.status === 'finished');
        return (
          <div className="panel p-5 mb-5 border-mint/30 bg-mint/5 flex flex-wrap items-center gap-4">
            <Sparkles size={22} className="mint" />
            <div className="flex-1">
              <h3 className="text-sm">بطولة متأهلة من {source?.name || 'بطولة سابقة'}</h3>
              <p className="text-[11px] muted mt-1">
                المشاركة مخصصة لأصحاب أول {t.qualifiers} مراكز في ترتيب {source?.name}.{' '}
                {sourcePlayed
                  ? 'اعتمدت إدارة الدوري المتأهلين من الترتيب النهائي.'
                  : 'تُحدد أسماء المتأهلين تلقائياً فور اعتماد نتائج البطولة المصدر.'}
              </p>
            </div>
            {t.teamIds.length > 0 && sourcePlayed && (
              <div className="flex -space-x-2">
                {t.teamIds.map(id => {
                  const team = data.teams.find(x => x.id === id);
                  return (
                    <Link key={id} href={`/teams/${id}`} title={team?.name}>
                      <TeamCrest team={team} size={34} />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })() : null}

      <div className="panel p-6 mb-6 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <Trophy size={46} strokeWidth={1.3} className="gold" />
          <div className="flex gap-3 flex-wrap">
            {data.teams
              .filter(team => t.teamIds.includes(team.id))
              .map(team => (
                <Link key={team.id} href={`/teams/${team.id}`} title={team?.name}>
                  <TeamCrest team={team} size={40} />
                </Link>
              ))}
          </div>
        </div>
        <div className="flex items-center gap-5 text-xs muted">
          <span>{t.teamIds.length} فرق</span>
          <span>{matches.length} مواجهة</span>
          <span className="flex items-center gap-1">
            <CalendarDays size={13} />
            {arabicDate(t.startDate)}
          </span>
          {data.me?.role === 'super' && (
            <button className="btn btn-secondary btn-sm" onClick={() => setConfirm(true)}>
              <Sparkles size={14} />توليد الجدول
            </button>
          )}
        </div>
      </div>

      {champion && (
        <div className="panel p-6 mb-6 flex items-center gap-5 border-gold/40 bg-gold/5">
          <TeamCrest team={champion} size={65} />
          <div>
            <span className="text-xs gold">بطل البطولة</span>
            <h2 className="text-2xl">{champion.name}</h2>
          </div>
          <Trophy size={48} className="gold mr-auto" />
        </div>
      )}

      {/* تبويبات البطولة */}
      <div className="tabs mb-5">
        {t.format !== 'cup' && (
          <button
            className={`tab ${tab === 'table' || tab === 'groups' ? 'active' : ''}`}
            onClick={() => setTab(t.format === 'groups' ? 'groups' : 'table')}
          >
            <ListOrdered size={15} className="inline ml-1" />
            جدول الترتيب
          </button>
        )}
        {t.format !== 'league' && (
          <button
            className={`tab ${tab === 'bracket' ? 'active' : ''}`}
            onClick={() => setTab('bracket')}
          >
            <GitBranch size={15} className="inline ml-1" />
            {t.format === 'groups' ? 'الطريق إلى النهائي' : 'شجرة البطولة'}
          </button>
        )}
        <button
          className={`tab ${tab === 'matches' ? 'active' : ''}`}
          onClick={() => setTab('matches')}
        >
          <CalendarDays size={15} className="inline ml-1" />
          جدول المواجهات
        </button>
        <button
          className={`tab ${tab === 'stats' ? 'active' : ''}`}
          onClick={() => setTab('stats')}
        >
          <BarChart3 size={15} className="inline ml-1" />
          إحصائيات وسجلات البطولة
        </button>
      </div>

      {tab === 'stats' ? (
        <TournamentStatsOverview tournamentId={id} />
      ) : tab === 'groups' ? (
        <div className="flex flex-col gap-6">
          {groups.map(g => (
            <div className="panel" key={g}>
              <div className="panel-head">
                <h2 className="panel-title">{g}</h2>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => openExport({ kind: 'table', id, group: g })}
                >
                  <Download size={14} />حفظ المجموعة
                </button>
              </div>
              <StandingsTable tournamentId={id} group={g} />
              <p className="p-4 text-[11px] muted">يتأهل أول فريقين من كل مجموعة إلى نصف النهائي.</p>
            </div>
          ))}
          <button className="btn btn-secondary self-start" onClick={() => setTab('bracket')}>
            شاهد الطريق إلى النهائي<ArrowLeft size={15} />
          </button>
        </div>
      ) : tab === 'table' ? (
        <div className="panel">
          <StandingsTable tournamentId={id} />
          <div className="p-5 text-xs muted">
            الفوز 3 نقاط · التعادل نقطة واحدة · تُحسم الأفضلية بفارق الأهداف ثم الأهداف المسجلة.
          </div>
        </div>
      ) : tab === 'bracket' ? (
        <>
          {stages.length ? (
            <div className="bracket">
              {stages.map(stage => (
                <div className="bracket-round" key={stage}>
                  <h3>{matches.find(m => m.stage === stage)?.round}</h3>
                  {matches
                    .filter(m => m.stage === stage)
                    .sort((a, b) => (a.bracketSlot || 0) - (b.bracketSlot || 0))
                    .map(m => (
                      <BracketMatch
                        key={m.id}
                        match={m}
                        pending={t.format === 'groups' && groupPending && m.stage !== 'group'}
                        pendingLabels={
                          m.bracketSlot === 0
                            ? ['متصدر المجموعة الأولى', 'ثاني المجموعة الثانية']
                            : ['متصدر المجموعة الثانية', 'ثاني المجموعة الأولى']
                        }
                      />
                    ))}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="شجرة البطولة تنتظر الانطلاق"
              description="يمكن لمدير المنصة توليد المواجهات تلقائياً."
            />
          )}
          <p className="text-[11px] muted mt-3 flex items-center gap-2">
            <Info size={14} />يتأهل الفائز تلقائياً عند اعتماد النتيجة. التعادل يُحسم بركلات الترجيح.
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-6">
          {[...new Set(matches.map(m => m.round))]
            .sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }))
            .map(round => {
              const fixtures = matches.filter(m => m.round === round);
              const byes = t.format === 'league' ? roundByes(t.teamIds, fixtures) : [];
              return (
                <section key={round}>
                  <h2 className="text-sm mb-3">{round || 'المواجهات'}</h2>
                  <div className="match-list">
                    {fixtures.map(m => (
                      <MatchRow key={m.id} match={m} />
                    ))}
                  </div>
                  {byes.map(teamId => (
                    <p key={teamId} className="text-xs muted mt-3 flex items-center gap-2">
                      <TeamCrest team={data.teams.find(team => team.id === teamId)} size={22} />
                      {data.teams.find(team => team.id === teamId)?.name} · انتظار هذه الجولة
                    </p>
                  ))}
                </section>
              );
            })}
          {!matches.length && <EmptyState title="لم تُولّد المواجهات بعد" />}
        </div>
      )}

      {confirm && (
        <Modal title="توليد جدول المواجهات" onClose={() => setConfirm(false)}>
          <div className="flex gap-3">
            <Sparkles size={25} className="gold shrink-0" />
            <p className="text-sm leading-8">
              سيُستبدل جدول المباريات غير المنطلقة بمواجهات جديدة وفق نظام البطولة والفرق المشاركة. لا يمكن تنفيذ العملية إذا بدأت أي مباراة.
            </p>
          </div>
          <div className="form-actions">
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
              إلغاء
            </button>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const result = await act('tournament.generate', { id });
                setBusy(false);
                if (result) setConfirm(false);
              }}
            >
              {busy ? <Spinner /> : <Sparkles size={16} />}توليد {t.teamIds.length} فريقاً
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function RefereeStatsView({ tournamentId }: { tournamentId?: number }) {
  const { data } = useApp();
  const relevantMatches = data.matches.filter(m =>
    m.status === 'finished' && (!tournamentId || m.tournamentId === tournamentId)
  );

  const refMap = new Map<string, { name: string; count: number; yellow: number; red: number }>();

  relevantMatches.forEach(m => {
    const refName = (m.referee || '').trim();
    if (!refName) return;
    const item = refMap.get(refName) || { name: refName, count: 0, yellow: 0, red: 0 };
    item.count += 1;
    const mEvents = data.events.filter(e => e.matchId === m.id);
    item.yellow += mEvents.filter(e => e.type === 'yellow').length;
    item.red += mEvents.filter(e => e.type === 'red').length;
    refMap.set(refName, item);
  });

  const sortedRefs = Array.from(refMap.values()).sort((a, b) => b.count - a.count || (b.yellow + b.red) - (a.yellow + a.red));
  const topRef = sortedRefs[0];

  if (!sortedRefs.length) {
    return (
      <div className="panel p-12 text-center text-muted text-sm">
        لا توجد مباريات منتهية مسجل بها حكام لهذه البطولة حتى الآن.
      </div>
    );
  }

  return (
    <>
      {topRef && (
        <div className="panel p-6 mb-6 flex flex-wrap items-center gap-6 bg-gradient-to-l from-[#20392e] to-[#19272e]">
          <div className="avatar !w-20 !h-20 !text-3xl !border-mint/40 !bg-mint/10 !text-mint">
            ⚖️
          </div>
          <div className="flex-1">
            <span className="badge badge-mint mb-2">
              <Flag size={12} /> الحكم الأكثر إدارة للمباريات
            </span>
            <h2 className="text-2xl text-white font-bold">{topRef.name}</h2>
            <p className="text-xs muted mt-1">أدار {topRef.count} مباراة معتمدة في المنار</p>
          </div>
          <div className="flex items-center gap-6 px-4">
            <div className="text-center">
              <strong className="block text-4xl font-black mint num">{topRef.count}</strong>
              <span className="text-[10px] muted">مباريات</span>
            </div>
            <div className="text-center">
              <strong className="block text-4xl font-black gold num">{topRef.yellow}</strong>
              <span className="text-[10px] muted">إنذار أصفر</span>
            </div>
            <div className="text-center">
              <strong className="block text-4xl font-black text-red-400 num">{topRef.red}</strong>
              <span className="text-[10px] muted">طرد أحمر</span>
            </div>
          </div>
        </div>
      )}

      <div className="panel overflow-hidden">
        <div className="panel-head">
          <h2 className="panel-title flex items-center gap-2">
            <Flag size={18} className="mint" /> قائمة حكام الساحة ونشاطهم
          </h2>
          <span className="text-[10px] muted">{sortedRefs.length} حكام مسجلين</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="w-12 text-center">#</th>
                <th>اسم الحكم</th>
                <th className="text-center">المباريات المدارة</th>
                <th className="text-center">البطاقات الصفراء</th>
                <th className="text-center">البطاقات الحمراء</th>
                <th className="text-center">المعدل / لقاء</th>
              </tr>
            </thead>
            <tbody>
              {sortedRefs.map((ref, idx) => (
                <tr key={ref.name}>
                  <td className="text-center font-bold text-mint">{idx + 1}</td>
                  <td className="font-bold">{ref.name}</td>
                  <td className="text-center font-black num text-lg text-white">{ref.count}</td>
                  <td className="text-center num text-gold font-bold">{ref.yellow}</td>
                  <td className="text-center num text-red-400 font-bold">{ref.red}</td>
                  <td className="text-center num text-xs muted">
                    {((ref.yellow + ref.red) / Math.max(1, ref.count)).toFixed(1)} كرت
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
