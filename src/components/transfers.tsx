'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTransfers } from '@/lib/transfers.functions';
import { ArrowLeftRight, BadgeCheck, Check, Clock3, FileClock, Plus, ShieldCheck, X } from 'lucide-react';
import { useApp } from './context';
import { EmptyState, FormField, PageHeading } from './ui';
import { todayKey } from '@/lib/utils';

type SubjectType = 'player' | 'coach';
const statusText: Record<string, string> = { pending: 'بانتظار موافقة الفريقين', awaiting_league: 'بانتظار اعتماد الرابطة', completed: 'مكتمل', rejected: 'مرفوض' };

export function TransfersView() {
  const { data, act, notify } = useApp();
  const transferQuery = useQuery({ queryKey: ['transferRequests', data.me?.id ?? 'anon'], queryFn: () => fetchTransfers(), staleTime: 15_000 });
  const transferStorageReady = transferQuery.data?.ready === true;
  const isAdmin = data.me?.role === 'super';
  const canRequest = isAdmin || data.me?.role === 'team';
  const [subjectType, setSubjectType] = useState<SubjectType>('player');
  const [fromTeamId, setFromTeamId] = useState(data.me?.teamId || data.teams.find(team => team.approved)?.id || 0);
  const [toTeamId, setToTeamId] = useState(0);
  const [subjectId, setSubjectId] = useState(0);
  const [effectiveDate, setEffectiveDate] = useState(todayKey());
  const [requestNote, setRequestNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [windowOpen, setWindowOpen] = useState(data.labels?.transfer_window_open !== '0');
  const [windowStart, setWindowStart] = useState(data.labels?.transfer_window_start || '');
  const [windowEnd, setWindowEnd] = useState(data.labels?.transfer_window_end || '');

  const teams = data.teams.filter(team => team.approved || isAdmin);
  const sourceTeam = teams.find(team => team.id === fromTeamId);
  const players = data.players.filter(player => player.teamId === fromTeamId);
  const coachName = sourceTeam?.manager?.trim() || '';
  const visibleTransfers = [...(transferQuery.data?.transfers ?? [])].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  async function saveWindow() {
    setBusy(true);
    const saved = await act('settings.save', { transfer_window_open: windowOpen, transfer_window_start: windowStart, transfer_window_end: windowEnd });
    setBusy(false);
    if (saved) notify('تم حفظ إعدادات نافذة الانتقالات');
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fromTeamId || !toTeamId) return notify('اختر الفريقين أولاً', true);
    if (subjectType === 'player' && !subjectId) return notify('اختر اللاعب المراد انتقاله', true);
    if (subjectType === 'coach' && !coachName) return notify('لا يوجد اسم مدرب مسجل على الفريق المرسل', true);
    setBusy(true);
    const result = await act('transfer.request', {
      subjectType, subjectId: subjectType === 'player' ? subjectId : undefined,
      subjectName: subjectType === 'coach' ? coachName : undefined,
      fromTeamId, toTeamId, effectiveDate, requestNote,
    });
    setBusy(false);
    if (result) { setShowForm(false); setRequestNote(''); setSubjectId(0); await transferQuery.refetch(); }
  }

  async function run(action: string, id: number, extra: Record<string, unknown> = {}) {
    setBusy(true);
    const result = await act(action, { id, ...extra });
    setBusy(false);
    if (result) await transferQuery.refetch();
  }

  return <div className="space-y-5 max-w-6xl mx-auto">
    <PageHeading eyebrow="تنظيم الانتقالات وتوثيقها" title="مركز الانتقالات" description="طلبات واضحة بموافقة الفريقين واعتماد إدارة البطولة، مع سجل محفوظ لمسيرة اللاعبين والأجهزة الفنية.">
      {canRequest && <button className="btn btn-primary" onClick={() => setShowForm(value => !value)}><Plus size={16} />طلب انتقال</button>}
    </PageHeading>
    {transferQuery.data && !transferStorageReady && <div className="panel p-4 border-amber-500/40 text-amber-200 text-sm" role="status">ميزة الانتقالات تحتاج تطبيق ترحيل قاعدة البيانات قبل تفعيل الطلبات.</div>}
    {!data.me && <div className="panel p-4 text-sm muted">تسجيل الدخول مطلوب لتقديم الطلبات أو الموافقة عليها. يمكنك تصفح سجل الانتقالات المكتملة.</div>}

    {isAdmin && <section className="panel p-5 space-y-3"><h2 className="panel-title"><Clock3 size={16} className="gold" />نافذة التسجيل</h2><p className="text-xs muted">افتراضياً تكون الانتقالات مفتوحة بلا مواعيد إلزامية. حدّد موعداً إذا كانت لائحتكم المحلية تتطلب ذلك.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={windowOpen} onChange={event => setWindowOpen(event.target.checked)} />استقبال طلبات انتقال جديدة</label><div className="grid sm:grid-cols-2 gap-3"><FormField label="تبدأ في (اختياري)"><input type="date" className="input" value={windowStart} onChange={event => setWindowStart(event.target.value)} /></FormField><FormField label="تنتهي في (اختياري)"><input type="date" className="input" value={windowEnd} onChange={event => setWindowEnd(event.target.value)} /></FormField></div><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void saveWindow()}>حفظ إعدادات النافذة</button></section>}

    {showForm && canRequest && <form onSubmit={submit} className="panel p-5 sm:p-6 space-y-4">
      <h2 className="panel-title"><ArrowLeftRight size={17} className="mint" />طلب انتقال جديد</h2>
      <div className="grid sm:grid-cols-2 gap-4">
        <FormField label="نوع الانتقال"><select className="input" value={subjectType} onChange={event => { setSubjectType(event.target.value as SubjectType); setSubjectId(0); }}><option value="player">لاعب</option><option value="coach">مدرب / مسؤول فني</option></select></FormField>
        <FormField label="الفريق الحالي"><select className="input" value={fromTeamId || ''} onChange={event => { setFromTeamId(Number(event.target.value)); setSubjectId(0); }} required><option value="" disabled>اختر الفريق المرسل</option>{teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></FormField>
        {subjectType === 'player' ? <FormField label="اللاعب"><select className="input" value={subjectId || ''} onChange={event => setSubjectId(Number(event.target.value))} required><option value="" disabled>اختر اللاعب</option>{players.map(player => <option key={player.id} value={player.id}>{player.name} · #{player.number || '—'}</option>)}</select></FormField>
          : <FormField label="المدرب / المسؤول"><input className="input" value={coachName} readOnly placeholder="لا يوجد اسم مسجل للفريق" /></FormField>}
        <FormField label="الفريق المستقبل"><select className="input" value={toTeamId || ''} onChange={event => setToTeamId(Number(event.target.value))} required><option value="" disabled>اختر الفريق المستقبل</option>{teams.filter(team => team.id !== fromTeamId).map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></FormField>
        <FormField label="تاريخ النفاذ" hint="لا يكتمل الانتقال قبل موافقة الفريقين واعتماد الإدارة"><input className="input" type="date" min={todayKey()} value={effectiveDate} onChange={event => setEffectiveDate(event.target.value)} required /></FormField>
        <FormField label="ملاحظة (اختياري)"><input className="input" maxLength={500} value={requestNote} onChange={event => setRequestNote(event.target.value)} placeholder="تفاصيل أو اتفاق بين الفريقين" /></FormField>
      </div>
      <p className="text-xs muted">لن يتغير ارتباط اللاعب أو المدرب بالفريق حتى يوافق الفريقان وتعتمد إدارة البطولة الطلب.</p>
      <div className="form-actions"><button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>إلغاء</button><button className="btn btn-primary" disabled={busy || !transferStorageReady}>{busy ? 'جارٍ الإرسال…' : 'إرسال الطلب'}</button></div>
    </form>}

    <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="panel-title"><FileClock size={17} className="gold" />الطلبات والسجل</h2><span className="badge badge-muted">{visibleTransfers.length} طلب</span></div>
      {visibleTransfers.length ? visibleTransfers.map(request => {
        const from = data.teams.find(team => team.id === request.fromTeamId)?.name || 'فريق سابق';
        const to = data.teams.find(team => team.id === request.toTeamId)?.name || 'فريق';
        const canApprove = data.me?.role === 'team' && request.status === 'pending' && (data.me.teamId === request.fromTeamId ? !request.fromApprovedBy : data.me.teamId === request.toTeamId ? !request.toApprovedBy : false);
        const canReject = request.status === 'pending' || request.status === 'awaiting_league';
        const teamInvolved = data.me?.role === 'team' && (data.me.teamId === request.fromTeamId || data.me.teamId === request.toTeamId);
        return <article key={request.id} className="panel p-4 sm:p-5">
          <div className="flex flex-wrap justify-between gap-3"><div><div className="flex items-center gap-2"><span className="badge badge-muted">{request.subjectType === 'player' ? 'لاعب' : 'مدرب'}</span><span className={`badge ${request.status === 'completed' ? 'badge-green' : request.status === 'rejected' ? 'badge-muted' : 'badge-gold'}`}>{statusText[request.status] || request.status}</span></div><h3 className="text-lg font-bold mt-2">{request.subjectName}</h3><p className="text-sm muted mt-1">{from} <ArrowLeftRight size={13} className="inline mx-1" /> {to}</p></div><div className="text-xs muted"><Clock3 size={13} className="inline ml-1" />نفاذ {request.effectiveDate}</div></div>
          {request.requestNote && <p className="text-sm mt-3 p-3 rounded-lg bg-slate-900/40">{request.requestNote}</p>}
          {request.status === 'pending' && <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className={request.fromApprovedBy ? 'text-mint' : 'muted'}>{request.fromApprovedBy ? '✓' : '○'} موافقة الفريق الحالي</span><span className={request.toApprovedBy ? 'text-mint' : 'muted'}>{request.toApprovedBy ? '✓' : '○'} موافقة الفريق المستقبل</span></div>}
          {request.decisionNote && <p className="text-xs text-rose-300 mt-2">ملاحظة القرار: {request.decisionNote}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {canApprove && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void run('transfer.teamApprove', request.id)}><Check size={14} />موافقة فريقي</button>}
            {isAdmin && request.status === 'awaiting_league' && <button className="btn btn-primary btn-sm" disabled={busy || !transferStorageReady} onClick={() => void run('transfer.finalize', request.id)}><ShieldCheck size={14} />اعتماد وإكمال الانتقال</button>}
            {canReject && (isAdmin || teamInvolved) && <button className="btn btn-ghost btn-sm text-rose-300" disabled={busy} onClick={() => { const reason = window.prompt('سبب رفض الطلب (اختياري):') || ''; void run('transfer.reject', request.id, { reason }); }}><X size={14} />رفض الطلب</button>}
            {request.status === 'completed' && <span className="text-xs text-mint inline-flex items-center gap-1"><BadgeCheck size={14} />انتقال موثق</span>}
          </div>
        </article>;
      }) : <div className="panel p-6"><EmptyState icon={ArrowLeftRight} title="لا توجد انتقالات ظاهرة بعد" description="تظهر الطلبات الخاصة بفريقك، وسجل الانتقالات المكتملة للجميع." /></div>}
    </section>
  </div>;
}
