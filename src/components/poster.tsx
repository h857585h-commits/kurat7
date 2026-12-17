'use client';
import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import { CalendarDays, Clock3, MapPin, Flag, Shirt, UserRound, Trophy, Sparkles } from 'lucide-react';
import { TeamCrest } from './ui';
import { calculateTable, playerStats, arabicDate, arabicTime, positionLabels } from '@/lib/stats';
import type { Snapshot, Lineup } from '@/lib/data';
import type { ExportTarget } from './export-studio';
import { resolveBranding } from '@/lib/brand';
import { playerRp } from '@/lib/rp';
import { DigitalPlayerCard } from './player-card';
export type PosterSettings = { background: string; primary: string; secondary: string; template: 'modern' | 'classic' | 'dark'; details: boolean };
export const posterHeight = (size: string) => size === 'story' ? 1920 : size === 'pdf' ? 1527 : 1080;
function PosterMark({ color, size = 40 }: { color: string; size?: number }) { return <svg width={size} height={size * 1.12} viewBox="0 0 64 72" fill="none"><path d="M32 3 57 13v24c0 15-25 31-25 31S7 52 7 37V13Z" fill={color} /><path d="m18 43 3-23 11 13 11-13 3 23h-7l-2-12-5 7-5-7-2 12Z" fill="#17362b" /><path d="m32 8 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1Z" fill="#17362b" /></svg>; }
function Markings() { return <div style={{ position: 'absolute', inset: '4%', border: '2px solid #d8eac866', pointerEvents: 'none' }}><div style={{ position: 'absolute', top: '50%', left: 0, right: 0, borderTop: '2px solid #d8eac866' }} /><div style={{ position: 'absolute', width: '27%', aspectRatio: '1', border: '2px solid #d8eac866', borderRadius: '50%', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }} /><div style={{ position: 'absolute', width: '52%', height: '16%', border: '2px solid #d8eac866', left: '24%', top: -2 }} /><div style={{ position: 'absolute', width: '52%', height: '16%', border: '2px solid #d8eac866', left: '24%', bottom: -2 }} /><div style={{ position: 'absolute', width: '26%', height: '6%', border: '2px solid #d8eac866', left: '37%', top: -2 }} /><div style={{ position: 'absolute', width: '26%', height: '6%', border: '2px solid #d8eac866', left: '37%', bottom: -2 }} /><div style={{ position: 'absolute', width: 7, height: 7, borderRadius: '50%', background: '#d8eac899', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }} /></div>; }
export function PosterPitch({ positions, data, teamId, width, height, large = false, color }: { positions: Lineup['positions']; data: Snapshot; teamId: number; width: number; height: number; large?: boolean; color?: string }) {
  const team = data.teams.find(t => t.id === teamId); const shirtSize = large ? 65 : 40;
  return <div dir="ltr" style={{ width, height, position: 'relative', background: 'repeating-linear-gradient(0deg,#245b40 0px,#245b40 12.5%,#2b6448 12.5%,#2b6448 25%)', border: '2px solid #adc5a577', borderRadius: 8, overflow: 'hidden', flexShrink: 0 }}><Markings />{positions.map(pos => { const player = data.players.find(p => p.id === pos.playerId); if (!player) return null; return <div key={player.id} style={{ position: 'absolute', left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, -50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', width: large ? 144 : 82, zIndex: 2 }}><div style={{ width: shirtSize, height: shirtSize, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Shirt width={shirtSize} height={shirtSize} fill={color || team?.color || '#78dfab'} color="#173c2a" strokeWidth={1} /><b style={{ position: 'absolute', top: large ? 17 : 10, fontFamily: 'Cairo', fontSize: large ? 24 : 14, color: '#18372a' }}>{player.number}</b></div><span style={{ fontFamily: 'Tajawal', direction: 'rtl', textAlign: 'center', fontSize: large ? 21 : 10, color: '#fff', background: '#15372deb', padding: large ? '4px 9px' : '2px 6px', borderRadius: 4, marginTop: 3, whiteSpace: 'nowrap', lineHeight: 1.4, maxWidth: large ? 'none' : '100%', overflow: large ? 'visible' : 'hidden', textOverflow: large ? 'clip' : 'ellipsis', fontWeight: 700 }}>{large ? player.name.split(' ').slice(0, 2).join(' ') : player.name.split(' ')[0]}</span></div>; })}</div>;
}
export const Poster = forwardRef<HTMLDivElement, { data: Snapshot; target: ExportTarget; settings: PosterSettings; size: string }>(function Poster({ data, target, settings, size }, ref) {
  const brand = resolveBranding(data.branding);
  const height = posterHeight(size), story = size === 'story'; const classic = settings.template === 'classic'; const fg = classic ? '#193a2d' : '#f0f5ef', muted = classic ? '#6a7f71' : '#a3bcb1', { primary, secondary, background } = settings;
  const match = data.matches.find(m => m.id === target.id);
  const isTournamentKind = ['table', 'fixtures', 'results', 'cards'].includes(target.kind);
  const tournament = data.tournaments.find(t => t.id === (isTournamentKind ? target.id : match?.tournamentId)) || data.tournaments[0];
  const teams = data.teams.filter(t => tournament?.teamIds.includes(t.id)); const table = calculateTable(data.matches, teams.length ? teams : data.teams, tournament?.id, target.group);
  const home = data.teams.find(t => t.id === match?.homeId), away = data.teams.find(t => t.id === match?.awayId);
  const teamId = target.teamId || match?.homeId || data.teams[0]?.id; const team = data.teams.find(t => t.id === teamId); const lineup = data.lineups.find(l => l.matchId === target.id && l.teamId === teamId);
  const player = data.players.find(p => p.id === target.id); const stats = player ? playerRp(data).find(p => p.id === player.id) : null; const playerTeam = data.teams.find(t => t.id === player?.teamId);
  const rowHeight = Math.min(story ? 102 : size === 'pdf' ? 85 : 64, (height - (story ? 650 : 430)) / Math.max(1, table.length + 1));
  const base: CSSProperties = { width: 1080, height, boxSizing: 'border-box', background, color: fg, fontFamily: 'Cairo, sans-serif', direction: 'rtl', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: '48px 58px 0' };
  const title = (text: string, sub?: string): ReactNode => <div style={{ textAlign: 'center', marginTop: story ? 65 : 20, marginBottom: story ? 52 : 20 }}><div style={{ color: secondary, fontSize: 23, fontWeight: 600, marginBottom: 9 }}>{sub || tournament?.name || 'كرة القدم الشعبية في المنار'}</div><h1 style={{ fontFamily: 'Cairo', fontSize: target.kind === 'player' || target.kind === 'lineup' ? 52 : 62, fontWeight: 900, lineHeight: 1.5, margin: 0 }}>{text}</h1><div style={{ width: 76, height: 5, background: primary, margin: '18px auto 0', borderRadius: 2 }} /></div>;
  return <div ref={ref} data-export-poster="true" style={base}>
    <div style={{ position: 'absolute', inset: 18, border: `1px solid ${primary}${classic ? '60' : '20'}`, pointerEvents: 'none', borderRadius: settings.template === 'modern' ? 0 : 5 }} />
    {settings.template === 'modern' && <><div style={{ position: 'absolute', width: 470, height: 470, border: `70px solid ${primary}08`, transform: 'rotate(35deg)', top: -210, left: -200 }} /><div style={{ position: 'absolute', width: 500, height: 500, border: `1px solid ${primary}16`, transform: 'rotate(35deg)', bottom: 30, right: -330 }} /></>}
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 23, borderBottom: `1px solid ${primary}35`, position: 'relative', flexShrink: 0 }}><div style={{ display: 'flex', alignItems: 'center', gap: 13 }}><PosterMark color={primary} size={35} /><strong style={{ fontSize: 28, fontWeight: 800 }}>{brand.siteName}</strong></div><span style={{ color: muted, fontSize: 20 }}>{brand.location}</span></div>
    <div style={{ flex: 1, position: 'relative', paddingBottom: 25, display: 'flex', flexDirection: 'column', justifyContent: target.kind === 'table' ? 'flex-start' : 'center' }}>
      {target.kind === 'table' && <>{title('جدول الترتيب', `${tournament?.name || 'دوري الأحياء'} • موسم ${tournament?.season || '2026'}`)}<div style={{ border: `1px solid ${primary}30`, borderRadius: 9, overflow: 'hidden', background: classic ? '#ffffff65' : '#071a202a' }}><div style={{ display: 'grid', gridTemplateColumns: settings.details ? '48px 1fr 60px 60px 60px 60px 60px 60px 66px 80px' : '60px 1fr 100px 100px 110px', background: primary + '19', color: primary, padding: '15px 13px', fontSize: 20, textAlign: 'center', fontWeight: 700 }}><span>#</span><span style={{ textAlign: 'right' }}>الفريق</span><span>لعب</span>{settings.details && <><span>فاز</span><span>تعادل</span><span>خسر</span><span>له</span><span>عليه</span></>}<span>الفارق</span><span>نقاط</span></div>{table.map((row, index) => { const t = data.teams.find(t => t.id === row.teamId); return <div key={row.teamId} style={{ display: 'grid', gridTemplateColumns: settings.details ? '48px 1fr 60px 60px 60px 60px 60px 60px 66px 80px' : '60px 1fr 100px 100px 110px', alignItems: 'center', height: rowHeight, padding: '0 13px', fontSize: rowHeight < 42 ? 19 : 24, textAlign: 'center', borderTop: `1px solid ${primary}14`, background: index < 3 ? primary + '09' : 'transparent' }}><span style={{ color: index < 3 ? primary : muted, fontWeight: 800 }}>{index + 1}</span><span style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}><TeamCrest team={t} size={rowHeight < 42 ? 26 : 36} />{t?.name}</span><span>{row.played}</span>{settings.details && <><span>{row.won}</span><span>{row.drawn}</span><span>{row.lost}</span><span>{row.gf}</span><span>{row.ga}</span></>}<span dir="ltr" style={{ color: row.gd > 0 ? primary : muted }}>{row.gd > 0 ? '+' : ''}{row.gd}</span><strong style={{ color: primary, fontSize: rowHeight < 42 ? 23 : 29 }}>{row.points}</strong></div>; })}</div>{settings.details && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, color: muted, marginTop: 22 }}><span>الفوز 3 نقاط · التعادل نقطة واحدة</span><span>تُحدّث الإحصاءات بعد اعتماد النتائج</span></div>}{story && <div style={{ textAlign: 'center', marginTop: 100 }}><Trophy size={95} color={secondary} strokeWidth={1} style={{ margin: '0 auto 25px' }} /><div style={{ fontSize: 40, fontWeight: 800 }}>كل الأحياء. شغف واحد.</div><div style={{ color: muted, fontSize: 24, marginTop: 10 }}>من قلب المنار… إلى منصات التتويج</div></div>}</>}

      {target.kind === 'fixtures' && (() => {
        const upMatches = data.matches
          .filter(m => (!target.id || m.tournamentId === target.id) && m.status === 'scheduled' && (!target.round || m.round === target.round))
          .slice(0, story ? 8 : 6);
        const subTitle = target.round
          ? `${tournament?.name || 'دوري المنار'} • ${target.round}`
          : `${tournament?.name || 'دوري المنار'} • الجولات المرتقبة`;
        return (
          <>
            {title(target.round ? `مواجهات ${target.round}` : 'جدول المواجهات القادمة', subTitle)}
            <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 24 : 14, flex: 1, justifyContent: 'center' }}>
              {upMatches.length ? upMatches.map(m => {
                const h = data.teams.find(t => t.id === m.homeId);
                const a = data.teams.find(t => t.id === m.awayId);
                return (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: story ? '24px 30px' : '16px 22px', border: `1px solid ${primary}30`, borderRadius: 12, background: classic ? '#ffffff70' : '#071a2035' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '38%' }}>
                      <TeamCrest team={h} size={story ? 65 : 48} />
                      <strong style={{ fontSize: story ? 28 : 22, fontWeight: 800 }}>{h?.name}</strong>
                    </div>
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <span style={{ background: primary + '20', color: primary, padding: '4px 14px', borderRadius: 20, fontSize: story ? 20 : 16, fontWeight: 800 }}>VS</span>
                      <span style={{ fontSize: story ? 18 : 14, color: muted }}>{arabicTime(m.time)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14, width: '38%', textAlign: 'left' }}>
                      <strong style={{ fontSize: story ? 28 : 22, fontWeight: 800 }}>{a?.name}</strong>
                      <TeamCrest team={a} size={story ? 65 : 48} />
                    </div>
                  </div>
                );
              }) : (
                <div style={{ textAlign: 'center', color: muted, fontSize: 24, padding: 40 }}>
                  {target.round ? `لا توجد مباريات قادمة مسجلة في ${target.round}.` : 'لا توجد مباريات قادمة مجدولة حالياً.'}
                </div>
              )}
            </div>
            {settings.details && (
              <div style={{ textAlign: 'center', color: secondary, fontSize: 21, marginTop: 15 }}>
                كونوا في الموعد لمؤازرة فرقكم الشعبية
              </div>
            )}
          </>
        );
      })()}

      {target.kind === 'results' && (() => {
        const finMatches = data.matches
          .filter(m => (!target.id || m.tournamentId === target.id) && m.status === 'finished' && (!target.round || m.round === target.round))
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, story ? 8 : 6);
        const subTitle = target.round
          ? `${tournament?.name || 'دوري المنار'} • ${target.round}`
          : `${tournament?.name || 'دوري المنار'} • الحصاد المعتمد`;
        return (
          <>
            {title(target.round ? `نتائج ${target.round}` : 'نتائج المواجهات الأخيرة', subTitle)}
            <div style={{ display: 'flex', flexDirection: 'column', gap: story ? 24 : 14, flex: 1, justifyContent: 'center' }}>
              {finMatches.length ? finMatches.map(m => {
                const h = data.teams.find(t => t.id === m.homeId);
                const a = data.teams.find(t => t.id === m.awayId);
                return (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: story ? '22px 28px' : '15px 20px', border: `1px solid ${primary}35`, borderRadius: 12, background: classic ? '#ffffff70' : '#071a2035' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '36%' }}>
                      <TeamCrest team={h} size={story ? 62 : 46} />
                      <strong style={{ fontSize: story ? 26 : 21, fontWeight: 800 }}>{h?.name}</strong>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <strong dir="ltr" style={{ fontSize: story ? 42 : 32, fontWeight: 900, color: primary, letterSpacing: 2 }}>
                        {m.awayScore} - {m.homeScore}
                      </strong>
                      <div style={{ fontSize: 13, color: muted, marginTop: 2 }}>انتهت</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14, width: '36%' }}>
                      <strong style={{ fontSize: story ? 26 : 21, fontWeight: 800 }}>{a?.name}</strong>
                      <TeamCrest team={a} size={story ? 62 : 46} />
                    </div>
                  </div>
                );
              }) : (
                <div style={{ textAlign: 'center', color: muted, fontSize: 24, padding: 40 }}>
                  {target.round ? `لا توجد نتائج مسجلة في ${target.round}.` : 'لا توجد نتائج مباريات منتهية مسجلة بعد.'}
                </div>
              )}
            </div>
          </>
        );
      })()}

      {target.kind === 'cards' && (() => {
        const pStats = playerStats(data, target.id)
          .filter(p => (p.yellow || 0) > 0 || (p.red || 0) > 0)
          .sort((a, b) => ((b.red * 3) + b.yellow) - ((a.red * 3) + a.yellow))
          .slice(0, story ? 10 : 7);
        return (
          <>
            {title('سجل الانضباط والإنذارات', `${tournament?.name || 'دوري المنار'} • البطاقات الملونة`)}
            <div style={{ border: `1px solid ${primary}30`, borderRadius: 10, overflow: 'hidden', background: classic ? '#ffffff65' : '#071a202a' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '50px 1fr 120px 120px 120px', background: primary + '18', color: primary, padding: '14px 16px', fontSize: 20, fontWeight: 800, textAlign: 'center' }}>
                <span>#</span>
                <span style={{ textAlign: 'right' }}>اللاعب والفريق</span>
                <span>🟨 صفراء</span>
                <span>🟥 حمراء</span>
                <span>النقاط الجزائية</span>
              </div>
              {pStats.length ? pStats.map((p, i) => {
                const tm = data.teams.find(t => t.id === p.teamId);
                return (
                  <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '50px 1fr 120px 120px 120px', alignItems: 'center', padding: '12px 16px', fontSize: 21, borderTop: `1px solid ${primary}12`, textAlign: 'center' }}>
                    <span style={{ color: i < 3 ? secondary : muted, fontWeight: 800 }}>{i + 1}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'right' }}>
                      <TeamCrest team={tm} size={28} />
                      <div>
                        <strong style={{ display: 'block' }}>{p.name}</strong>
                        <span style={{ fontSize: 14, color: muted }}>{tm?.name}</span>
                      </div>
                    </div>
                    <span style={{ color: '#e9ce83', fontWeight: 800, fontSize: 24 }}>{p.yellow}</span>
                    <span style={{ color: '#ff6b6b', fontWeight: 800, fontSize: 24 }}>{p.red}</span>
                    <span style={{ color: primary, fontWeight: 800, fontSize: 22 }}>{(p.red * 3) + p.yellow}</span>
                  </div>
                );
              }) : (
                <div style={{ padding: 30, textAlign: 'center', color: muted, fontSize: 20 }}>لا توجد بطاقات مسجلة في هذه البطولة.</div>
              )}
            </div>
            {settings.details && (
              <div style={{ textAlign: 'center', fontSize: 17, color: muted, marginTop: 18 }}>
                يتم احتساب نقطة للبطاقة الصفراء و3 نقاط للبطاقة الحمراء وفق لائحة العقوبات المعتمدة
              </div>
            )}
          </>
        );
      })()}

      {target.kind === 'match' && match && <>{title('المواجهة تنتظر الجميع', `${tournament?.name || 'مباراة ودية'}${match.round ? ` • ${match.round}` : ''}`)}<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', margin: story ? '45px 0 75px' : '13px 0 30px' }}><div style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 20, width: 310 }}><TeamCrest team={home} size={story ? 245 : 205} /><strong style={{ fontSize: 46, fontWeight: 800 }}>{home?.name}</strong><span style={{ color: muted, fontSize: 22 }}>{home?.neighborhood}</span></div><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}><span style={{ fontFamily: 'Cairo', fontSize: 66, fontWeight: 900, color: secondary, fontStyle: 'italic' }}>VS</span>{match.status !== 'scheduled' ? <strong dir="ltr" style={{ fontSize: 62, fontWeight: 900 }}>{match.awayScore} - {match.homeScore}</strong> : <span style={{ width: 45, height: 3, background: primary }} />}{match.status === 'live' && <span style={{ color: primary, fontSize: 23 }}>مباشر • الدقيقة {match.minute}</span>}{match.status === 'finished' && <span style={{ color: muted, fontSize: 21 }}>النتيجة النهائية</span>}</div><div style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 20, width: 310 }}><TeamCrest team={away} size={story ? 245 : 205} /><strong style={{ fontSize: 46, fontWeight: 800 }}>{away?.name}</strong><span style={{ color: muted, fontSize: 22 }}>{away?.neighborhood}</span></div></div><div style={{ display: 'flex', justifyContent: 'center', gap: 40, padding: '25px 10px', borderTop: `1px solid ${primary}35`, borderBottom: `1px solid ${primary}35`, background: primary + '07', borderRadius: 7 }}><div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 26 }}><CalendarDays size={29} color={primary} />{arabicDate(match.date)}</div><div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 27 }}><Clock3 size={29} color={primary} />{arabicTime(match.time)}</div></div>{settings.details && <div style={{ display: 'flex', justifyContent: 'center', gap: 36, marginTop: 29, fontSize: 23, color: muted }}><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><MapPin size={25} color={secondary} />{match.stadium}</span>{match.referee && <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Flag size={25} color={secondary} />{match.referee}</span>}</div>}<div style={{ textAlign: 'center', color: secondary, fontSize: story ? 33 : 24, marginTop: story ? 100 : 34, fontWeight: 600 }}>الكرة إلنا. والملعب يجمعنا.</div></>}
      {target.kind === 'lineup' && <>{title(`تشكيلة ${team?.name || 'الفريق'}`, `${match ? `${home?.name} × ${away?.name}` : 'اختيارات المدرب'} • خطة ${lineup?.formation || '4-3-3'}`)}<div style={{ display: 'flex', justifyContent: 'center' }}><PosterPitch positions={lineup?.positions || []} data={data} teamId={teamId ?? 0} width={story ? 830 : 690} height={story ? 1120 : 570} large color={team?.color} /></div>{settings.details && match && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, fontSize: 21, color: muted, marginTop: 20 }}><span>{arabicDate(match.date)}</span><span>{arabicTime(match.time)}</span><span>{match.stadium}</span></div>}</>}
      {target.kind === 'team' && team && <>
        {title(team.name, `${team.neighborhood} · منذ ${team.founded}`)}
        <div style={{ display: 'flex', justifyContent: 'center', margin: story ? '30px 0 40px' : '10px 0 24px' }}><TeamCrest team={team} size={story ? 250 : 195} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: story ? 44 : 26 }}>{[['لعب', calculateTable(data.matches, [team])[0].played], ['فاز', calculateTable(data.matches, [team])[0].won], ['له', calculateTable(data.matches, [team])[0].gf], ['نقاط', calculateTable(data.matches, [team])[0].points]].map(([l, v]) => <div key={String(l)} style={{ textAlign: 'center', border: `1px solid ${primary}35`, borderRadius: 9, padding: story ? '22px 8px' : '15px 8px', background: primary + '0c' }}><strong style={{ display: 'block', fontSize: story ? 48 : 38, color: primary }}>{v as number}</strong><span style={{ fontSize: 21, color: muted }}>{l as string}</span></div>)}</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 40, fontSize: 24, color: muted, marginBottom: story ? 60 : 26 }}><span>الملعب: {team.stadium}</span><span>المدرب: {team.manager}</span></div>
        {settings.details && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26 }}>
          <div style={{ border: `1px solid ${primary}30`, borderRadius: 10, padding: 22 }}><div style={{ color: secondary, fontSize: 22, marginBottom: 12 }}>أبرز اللاعبين</div>{data.players.filter(pl => pl.teamId === team.id).slice(0, 5).map(pl => <div key={pl.id} style={{ display: 'flex', fontSize: 22, padding: '7px 0', borderTop: `1px solid ${primary}14` }}><b style={{ color: primary, width: 44 }}>{pl.number}</b><span>{pl.name}</span></div>)}</div>
          <div style={{ border: `1px solid ${primary}30`, borderRadius: 10, padding: 22 }}><div style={{ color: secondary, fontSize: 22, marginBottom: 12 }}>إنجازات نفخر بها</div>{(team.achievements.length ? team.achievements : ['بداية كتابة التاريخ في هذا الموسم']).map((a, i) => <div key={i} style={{ fontSize: 21, padding: '7px 0', display: 'flex', gap: 10 }}><span style={{ color: secondary }}>◆</span>{a}</div>)}</div>
        </div>}
        {story && <div style={{ textAlign: 'center', marginTop: 70, fontSize: 34, color: secondary, fontWeight: 800 }}>حيّنا… فريقنا</div>}
      </>}
      {target.kind === 'report' && match && (() => { const evs = data.events.filter(e => e.matchId === match.id && e.type !== 'score'); const motm = match.motmPlayerId ? data.players.find(p => p.id === match.motmPlayerId) : undefined;
        return <>{title('تقرير المباراة', `${tournament?.name || 'مباراة ودية'}${match.round ? ` · ${match.round}` : ''}`)}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 46, marginBottom: story ? 56 : 30 }}><TeamCrest team={home} size={story ? 165 : 130} /><div style={{ textAlign: 'center' }}><strong dir="ltr" style={{ fontSize: story ? 82 : 64, fontWeight: 900 }}>{match.awayScore} - {match.homeScore}</strong><div style={{ fontSize: 20, color: muted, marginTop: 6 }}>{arabicDate(match.date)} · {arabicTime(match.time)}</div></div><TeamCrest team={away} size={story ? 165 : 130} /></div>
          <div style={{ border: `1px solid ${primary}30`, borderRadius: 10, padding: story ? '20px 26px' : '12px 22px', background: classic ? '#ffffff66' : '#071a2030' }}>
            <div style={{ color: secondary, fontSize: 22, marginBottom: 10 }}>الأهداف والبطاقات</div>
            {evs.length ? evs.slice(0, story ? 12 : 8).map(e => { const pl = data.players.find(x => x.id === e.playerId); const tm = data.teams.find(x => x.id === e.teamId); return <div key={e.id} style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: 21, padding: '7px 0', borderTop: `1px solid ${primary}12` }}><b style={{ color: primary, width: 54 }}>{e.minute > 0 ? `${e.minute}′` : '—'}</b><span style={{ width: 100, color: muted }}>{e.type === 'goal' ? '⚽ هدف' : e.type === 'yellow' ? '🟨 صفراء' : e.type === 'red' ? '🟥 حمراء' : '🤷 عكسي'}</span><span style={{ flex: 1 }}>{pl?.name || e.recordedName}</span><span style={{ color: muted }}>{tm?.name}</span></div>; }) : <div style={{ fontSize: 20, color: muted }}>مباراة دون أحداث مسجلة.</div>}
          </div>
          {settings.details && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26, fontSize: 20, color: muted }}><span>الملعب: {match.stadium}</span><span>حكم الساحة: {match.referee || 'غير مسجّل'}</span>{motm && <span style={{ color: secondary }}>نجم المباراة: {motm.name}</span>}</div>}
          {match.report && settings.details && <p style={{ marginTop: 22, fontSize: 19, lineHeight: 2, color: muted, textAlign: 'center', maxWidth: 900, marginInline: 'auto' }}>{String(match.report).slice(0, story ? 300 : 220)}</p>}
        </>; })()}
      {target.kind === 'news' && (() => { const article = data.news.find(n => n.id === target.id) || data.news[0]; if (!article) return null;
        return <>{title(article.category, `من أخبار ${brand.siteName}`)}<div style={{ border: `1px solid ${primary}35`, borderRadius: 12, padding: story ? 40 : 30, background: classic ? '#ffffff70' : '#071a202e' }}>
          <h2 style={{ fontFamily: 'Cairo', fontSize: story ? 52 : 44, fontWeight: 900, lineHeight: 1.7, margin: 0 }}>{article.title}</h2>
          <p style={{ fontSize: 24, lineHeight: 2.1, color: muted, marginTop: 22 }}>{article.excerpt}</p>
          <div style={{ height: 3, background: primary, margin: '26px 0', width: 120, borderRadius: 2 }} />
          <p style={{ fontSize: 21, lineHeight: 2.1, color: classic ? '#3f5549' : '#b8c9c2', whiteSpace: 'pre-line' }}>{String(article.body).slice(0, story ? 700 : 420)}…</p>
        </div><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26, fontSize: 20, color: muted }}><span>{arabicDate(article.createdAt.toISOString(), { day: 'numeric', month: 'long', year: 'numeric' })}</span><span>{article.views || 0} مشاهدة · {data.comments.filter(c => c.targetType === 'news' && c.targetId === article.id).length} تعليق</span></div></>; })()}
      {target.kind === 'player' && player && stats && <><div className="player-poster-card"><DigitalPlayerCard player={player} team={playerTeam} stats={stats} large /></div><div className="player-poster-caption">بطاقة اللاعب · التصنيف العام · إحصائيات المباريات المنتهية</div></>}
    </div>
    <div style={{ height: 94, flexShrink: 0, margin: '0 -58px', padding: '0 58px', background: classic ? '#e0e8dd' : '#0c221f', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `2px solid ${primary}66`, color: classic ? '#234735' : '#e8f3e9' }}><div style={{ display: 'flex', gap: 13, alignItems: 'center' }}><PosterMark color={primary} size={35} /><div><div style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.5 }}>{brand.siteName}</div><div style={{ fontFamily: 'Tajawal', fontSize: 16, color: classic ? '#617869' : '#a5beb0', direction: 'ltr' }}>{brand.siteNameEn}</div></div></div><div style={{ textAlign: 'left', fontSize: 17, color: classic ? '#617869' : '#a5beb0' }}><div>تصميم رسمي من {brand.studioName}</div><div style={{ fontFamily: 'Tajawal', fontSize: 12, letterSpacing: 2, marginTop: 5 }}>THE HEARTBEAT OF LOCAL FOOTBALL</div></div></div>
  </div>;
});

export function drawCanvasBranding(canvas: HTMLCanvasElement, settings: PosterSettings, size: string, siteName?: string, subtitle?: string, studioName?: string) {
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('متصفحك لا يدعم إنشاء الصور');
  const height = posterHeight(size), classic = settings.template === 'classic';
  ctx.save(); ctx.scale(canvas.width / 1080, canvas.height / height); ctx.fillStyle = classic ? '#e0e8dd' : '#0c221f'; ctx.fillRect(0, height - 94, 1080, 94); ctx.fillStyle = settings.primary; ctx.fillRect(0, height - 94, 1080, 2);
  ctx.save(); ctx.translate(965, height - 75); ctx.scale(.82, .82); ctx.beginPath(); ctx.moveTo(32, 3); ctx.lineTo(57, 13); ctx.lineTo(57, 37); ctx.bezierCurveTo(57, 52, 32, 68, 32, 68); ctx.bezierCurveTo(32, 68, 7, 52, 7, 37); ctx.lineTo(7, 13); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#17362b'; ctx.beginPath(); ctx.moveTo(18, 43); ctx.lineTo(21, 20); ctx.lineTo(32, 33); ctx.lineTo(43, 20); ctx.lineTo(46, 43); ctx.lineTo(39, 43); ctx.lineTo(37, 31); ctx.lineTo(32, 38); ctx.lineTo(27, 31); ctx.lineTo(25, 43); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.fillStyle = classic ? '#234735' : '#e8f3e9'; ctx.font = '800 27px Cairo'; ctx.fillText((siteName || '').trim() || 'منصة كرة المنار', 944, height - 48); ctx.direction = 'ltr'; ctx.fillStyle = classic ? '#617869' : '#a5beb0'; ctx.font = '500 17px Tajawal'; ctx.fillText(subtitle || 'كرة المنار', 944, height - 23); ctx.direction = 'rtl'; ctx.textAlign = 'left'; ctx.font = '500 18px Tajawal'; ctx.fillText(`تصميم رسمي من ${studioName || 'استوديو المنار'}`, 57, height - 48); ctx.direction = 'ltr'; ctx.textAlign = 'left'; ctx.font = '500 12px Tajawal'; ctx.fillText('THE HEARTBEAT OF LOCAL FOOTBALL', 57, height - 24); ctx.restore();
}
