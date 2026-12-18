import { useState } from 'react';
import { BadgeCheck, Link2, Plus, Shield, Trash2 } from 'lucide-react';
import Link from '@/lib/next-shims/link';
import { useApp } from './context';
import { TeamCrest } from './ui';
import { affiliationLabels, squadCategoryLabels, squadsForPlayer } from '@/lib/player-squads';

export function PlayerAffiliations({ playerId, primaryTeamId }: { playerId: number; primaryTeamId: number | null }) {
  const { data, act, notify } = useApp();
  const isAdmin = data.me?.role === 'super';
  const canManage = isAdmin || data.me?.role === 'team';
  const availableTeams = data.teams.filter(team => (isAdmin ? team.approved : team.id === data.me?.teamId));
  const [teamId, setTeamId] = useState(data.me?.teamId || availableTeams[0]?.id || 0);
  const [affiliationType, setAffiliationType] = useState<'club' | 'academy' | 'selection'>('selection');
  const [category, setCategory] = useState<'first' | 'youth' | 'junior'>('first');
  const [season, setSeason] = useState(String(new Date().getFullYear()));
  const [busy, setBusy] = useState(false);
  const links = squadsForPlayer(data, playerId);
  const primaryTeam = data.teams.find(team => team.id === primaryTeamId);

  async function addAffiliation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teamId) return notify('لا يوجد فريق متاح للربط', true);
    setBusy(true);
    const result = await act('player.squad.add', { playerId, teamId, affiliationType, squadCategory: category, season });
    setBusy(false);
    if (result) notify('تم ربط اللاعب بالجهة والفئة بنجاح');
  }

  async function deactivate(id: number) {
    if (!window.confirm('إيقاف هذا الارتباط؟ سيبقى محفوظاً في سجل اللاعب، ولن يظهر ضمن قوائم الفريق الحالية.')) return;
    setBusy(true);
    const result = await act('player.squad.remove', { id });
    setBusy(false);
    if (result) notify('تم إيقاف الارتباط مع الاحتفاظ بسجله');
  }

  return <section className="panel p-5 space-y-4">
    <div className="flex items-center justify-between gap-3"><h2 className="panel-title"><Link2 size={17} className="mint" />الفرق والجهات التي يمثّلها</h2><span className="badge badge-muted">{links.filter(link => link.active).length + (primaryTeam ? 1 : 0)} ارتباط نشط</span></div>
    {primaryTeam && <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-900/40 border border-slate-700/50">
      <TeamCrest team={primaryTeam} size={34} /><div className="min-w-0 flex-1"><Link href={`/teams/${primaryTeam.id}`} className="font-bold text-sm hover:text-mint">{primaryTeam.name}</Link><p className="text-[10px] muted">النادي الأساسي المسجل للاعب</p></div><span className="badge badge-green">أساسي</span>
    </div>}
    {links.length > 0 && <div className="space-y-2">{links.map(link => {
      const team = data.teams.find(item => item.id === link.teamId);
      if (!team) return null;
      return <div key={link.id} className={`flex items-center gap-3 p-3 rounded-lg border ${link.active ? 'bg-slate-900/30 border-slate-700/50' : 'bg-slate-900/10 border-slate-800/40 opacity-70'}`}>
        <TeamCrest team={team} size={34} /><div className="min-w-0 flex-1"><Link href={`/teams/${team.id}`} className="font-bold text-sm hover:text-mint">{team.name}</Link><p className="text-[10px] muted">{affiliationLabels[link.affiliationType as keyof typeof affiliationLabels] || 'جهة رياضية'} · {squadCategoryLabels[link.squadCategory as keyof typeof squadCategoryLabels] || link.squadCategory} · موسم {link.season}</p></div>
        {link.active ? <span className="badge badge-green"><BadgeCheck size={12} />نشط</span> : <span className="badge badge-muted">سابق</span>}
        {link.active && canManage && (isAdmin || data.me?.teamId === link.teamId) && <button type="button" className="icon-btn !w-8 !h-8 text-slate-500 hover:text-red-400" title="إيقاف الارتباط" disabled={busy} onClick={() => void deactivate(link.id)}><Trash2 size={14} /></button>}
      </div>;
    })}</div>}
    {canManage && <form onSubmit={addAffiliation} className="pt-3 border-t border-slate-700/50 space-y-3">
      <h3 className="text-xs font-bold flex items-center gap-2"><Plus size={14} className="mint" />إضافة ارتباط إضافي</h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <label className="text-[10px] muted">الفريق أو المنتخب<select className="input mt-1" value={teamId || ''} onChange={event => setTeamId(Number(event.target.value))} required><option value="" disabled>اختر الجهة</option>{availableTeams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
        <label className="text-[10px] muted">نوع الجهة<select className="input mt-1" value={affiliationType} onChange={event => setAffiliationType(event.target.value as typeof affiliationType)}><option value="club">نادي شعبي</option><option value="academy">أكاديمية</option><option value="selection">منتخب المنطقة</option></select></label>
        <label className="text-[10px] muted">الفئة<select className="input mt-1" value={category} onChange={event => setCategory(event.target.value as typeof category)}><option value="first">الفريق الأول</option><option value="youth">الشباب</option><option value="junior">الناشئين</option></select></label>
        <label className="text-[10px] muted">الموسم<input className="input mt-1" value={season} onChange={event => setSeason(event.target.value)} maxLength={12} placeholder="2026" required /></label>
      </div>
      <div className="flex items-center gap-2 text-[10px] muted"><Shield size={13} />الربط الإضافي لا يغيّر النادي الأساسي للاعب؛ ويتيح إضافته لقوائم مباريات الجهة المرتبطة.</div>
      <button className="btn btn-secondary btn-sm" disabled={busy || !teamId}>{busy ? 'جارٍ الحفظ…' : 'حفظ الارتباط'}</button>
    </form>}
    {!primaryTeam && links.length === 0 && <p className="text-xs muted">لم يُربط هذا اللاعب بنادٍ أو منتخب بعد.</p>}
  </section>;
}
