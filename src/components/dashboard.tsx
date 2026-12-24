'use client';
import { useEffect, useRef, useState } from 'react';
import Link from '@/lib/next-shims/link';
import { ShieldCheck, Plus, Users, CalendarDays, Trophy, Newspaper, Pencil, Trash2, Check, Copy, Link2, Shield, UserRound, Palette, ImagePlus, LayoutDashboard, Vote, MessageCircle, Flag, ArrowLeft, LockKeyhole, Sparkles, Clock3, ListOrdered, Info, Import, Share2, Save, Send, Lock, Megaphone, BadgeCheck, BellRing, UploadCloud } from 'lucide-react';
import { useApp } from './context';
import { BRAND_DEFAULTS, resolveBranding } from '@/lib/brand';
import { PageHeading, TeamCrest, EmptyState, Spinner, FormField, Modal } from './ui';
import { VerifyMark } from './badge';
import type { VerifyLevel } from '@/lib/perms';
import { MatchRow, MatchCard } from './cards';
import { LineupBuilder } from './lineup';
import { positionLabels, calculateTable, arabicDate } from '@/lib/stats';
import { playersForSquad } from '@/lib/player-squads';
import { socialMeta, resolveSocial, type SocialKey, type SocialMap } from './socials';
import type { Snapshot } from '@/lib/data';
import { PERMISSION_GROUPS, ROLE_PRESETS, BADGES, type PermKey } from '@/lib/perms';
import { Upload } from 'lucide-react';
import { copyText, compressImage, formatFileSize } from '@/lib/utils';
import { uploadPreparedImage } from '@/lib/media-upload';
import { supabase } from '@/integrations/supabase/client';
import { WeeklySummarySection } from './weekly-summary';

function BackupsSection() {
  const { act, notify } = useApp(); const [busy, setBusy] = useState(false); const fileRef = useRef<HTMLInputElement>(null);
  async function exportBackup() {
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('سجّل دخولك أولاً');
      const response = await fetch('/api/backup', { headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.error || 'تعذّر تصدير النسخة الاحتياطية'); }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `manar-backup-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 15000);
      const skipped = response.headers.get('X-Manar-Skipped-Tables');
      notify(skipped ? `تم تنزيل النسخة؛ جداول اختيارية غير موجودة في قاعدة البيانات: ${skipped}` : 'تم تنزيل النسخة الاحتياطية. احتفظ بها في مكان آمن.');
    } catch (error) { notify((error as Error).message, true); }
    finally { setBusy(false); }
  }
  async function importBackup(file: File) {
    setBusy(true); const form = fileRef.current;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      if (!Array.isArray(parsed.teams) || (parsed.app !== 'manar-football' && parsed.app !== 'fuhud-football')) {
        throw new Error('هذا الملف ليس نسخة منصة المنار الرياضية الاحتياطية. اختر ملف JSON صادراً من المنصة.');
      }
      if (!window.confirm(`ستُضاف السجلات الناقصة من النسخة (${(parsed.teams as unknown[]).length} فرق). لن تُحذف البيانات الحالية ولن تُستبدل السجلات المتطابقة. هل تريد المتابعة؟`)) return;
      const result = await act('backup.import', { data: parsed }, { silent: true, throwErrors: true });
      if (result) { notify(`اكتمل الاستيراد: ${Number(result.imported || 0)} سجل جديد. يجري تحديث الصفحة…`); setTimeout(() => window.location.reload(), 1200); }
    } catch (error) { const e = error as Error; notify(e.message === 'Unexpected token' ? 'الملف ليس JSON صالحاً. اختر ملف النسخة الاحتياطية الصحيح.' : e.message, true); }
    finally { setBusy(false); if (form) form.value = ''; }
  }
  async function cleanupDuplicates() {
    if (!window.confirm('هل تريد فحص قاعدة البيانات ودمج أي لاعبين مكررين وحذف النسخ الزائدة مع الحفاظ على كل إحصائياتهم؟')) return;
    setBusy(true);
    const res = await act('players.cleanupDuplicates', {}, { silent: true });
    setBusy(false);
    const merged = (res as { merged?: number } | null)?.merged ?? 0;
    if (merged > 0) {
      notify(`تم العثور على ${merged} لاعب مكرر وتم دمجهم وحذفهم بنجاح!`);
    } else {
      notify('فحص سليم! لا يوجد أي لاعب مكرر في المنصة.');
    }
  }
  return <>
    <div className="detail-grid"><div className="panel p-6"><h2 className="panel-title mb-2"><ShieldCheck size={19} className="mint" />قلعة البيانات الحصينة</h2><p className="text-[11px] muted leading-7 mb-5">نسخة واحدة تحفظ كل شيء: الفرق، اللاعبون، المباريات، البطولات، التشكيلات، الأخبار، الاستفتاءات، الأرشيف، وحتى الحسابات. صدّرها دورياً لتنام بقلب مطمئن.</p><div className="grid grid-cols-3 gap-3 mb-5 text-center">{[['فرق ولاعبون', Users], ['مباريات وبطولات', Trophy], ['حسابات واستفتاءات', Vote]].map(([label, Icon], i) => { const I = Icon as typeof Users; return <div key={i} className="p-3 rounded-lg bg-[#14262a] border border-slate-600/40 text-[10px] muted"><I size={18} className="mint mx-auto mb-2" />{String(label)}</div>; })}</div><button className="btn btn-primary w-full" onClick={exportBackup} disabled={busy}>{busy ? <Spinner /> : <ShieldCheck size={16} />}تصدير نسخة احتياطية كاملة (JSON)</button><p className="text-[9px] muted text-center mt-3">تُستثنى الجلسات المؤقتة وكلمات المرور. ملفات التخزين السحابي تبقى فيه وتُحفظ روابطها في النسخة.</p></div><div className="panel p-6 border-gold/30"><h2 className="panel-title mb-2"><Clock3 size={18} className="gold" />استعادة من نسخة</h2><p className="text-[11px] muted leading-7 mb-5">تُستعاد السجلات الناقصة بنفس المعرفات والعلاقات دون حذف البيانات الحالية. إذا تعذّر الاستيراد، يمكن إعادة المحاولة بأمان.</p><label className="block p-8 border-2 border-dashed border-gold/40 rounded-xl text-center cursor-pointer hover:border-gold transition-colors"><input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) void importBackup(file); }} />{busy ? <Spinner size={30} /> : <Import size={30} className="gold mx-auto" />}<strong className="block text-sm mt-3">اختر ملف النسخة الاحتياطية</strong><span className="text-[10px] muted block mt-1">JSON · صادر من منصة المنار الرياضية فقط</span></label><p className="text-[9px] text-red-300/70 mt-3 leading-6">لا تُستبدل السجلات الموجودة. إذا حدث خطأ بعد إضافة بعض السجلات، تبقى البيانات الحالية محفوظة ويمكن إعادة الاستيراد.</p></div></div>
    <div className="panel p-6 mt-6 border-mint/30">
      <h2 className="panel-title mb-2">
        <Users size={18} className="mint" />
        فحص وتنظيف اللاعبين المكررين
      </h2>
      <p className="text-[11px] muted leading-7 mb-4">
        يفحص سجلات كل الفرق تلقائياً، ويكتشف الأسماء المكررة بحساب الفوارق الإملائية، ويدمج أهدافهم وبطاقاتهم في السجل الأصلي ويحذف التكرار الزائد.
      </p>
      <button className="btn btn-secondary w-full" onClick={cleanupDuplicates} disabled={busy}>
        {busy ? <Spinner /> : <ShieldCheck size={16} />}
        بدء الفحص وحذف اللاعبين المكررين
      </button>
    </div>
  </>;
}

function SocialLinksSection() {
  const { data, act } = useApp(); const [busy, setBusy] = useState(false);
  const stored = data.social as Partial<SocialMap> | undefined;
  const [values, setValues] = useState<Record<SocialKey, { url: string; handle: string }>>(() => Object.fromEntries(socialMeta.map(m => [m.key, { url: stored?.[m.key]?.url || '', handle: stored?.[m.key]?.handle || '' }])) as Record<SocialKey, { url: string; handle: string }>);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    for (const m of socialMeta) { const url = values[m.key].url.trim(); if (url && !/^https?:\/\//i.test(url)) { setError(`رابط ${m.label} يجب أن يبدأ بـ https://`); return; } }
    setBusy(true); const payload: Record<string, string> = {}; for (const m of socialMeta) { payload[`${m.key}_url`] = values[m.key].url.trim(); payload[`${m.key}_handle`] = values[m.key].handle.trim(); }
    const result = await act('social.save', payload); setBusy(false); if (!result) return;
  }
  return <div className="panel p-6 sm:p-7"><div className="flex items-center justify-between flex-wrap gap-3 mb-2"><h2 className="panel-title"><Share2 size={19} className="mint" />روابط حسابات المنصة الرسمية</h2><span className="text-[10px] muted flex items-center gap-2"><LockKeyhole size={12} />يظهر التعديل للجماهير في صفحة «من نحن» وفوترة الصفحات مباشرة</span></div><p className="text-[11px] muted leading-7 mb-6">هذه التفاصيل (الرابط + المعرف الظاهر تحت الزر) تظهر في صفحة «من نحن». اترك أي رابط فارغاً ليعود تلقائياً إلى إعدادات الاستضافة (NEXT_PUBLIC_*) أو إلى الرابط الافتراضي للمنصة.</p><form onSubmit={submit} className="flex flex-col gap-3">{socialMeta.map(({ key, label, Icon }) => { const preview = resolveSocial(key, stored?.[key]); return <div key={key} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-lg bg-[#14262a] border border-slate-600/35"><div className="flex items-center gap-3 sm:w-36 shrink-0"><span className="w-9 h-9 rounded-lg bg-mint/10 text-mint flex items-center justify-center"><Icon /></span><strong className="text-xs">{label}</strong></div><input className="input flex-1" dir="ltr" placeholder={preview.url} aria-label={`رابط ${label}`} value={values[key].url} onChange={e => setValues(v => ({ ...v, [key]: { ...v[key], url: e.target.value } }))} /><input className="input sm:!w-52" placeholder={preview.handle} aria-label={`معرف ${label}`} value={values[key].handle} onChange={e => setValues(v => ({ ...v, [key]: { ...v[key], handle: e.target.value } }))} /></div>; })}{error && <p className="form-error" role="alert">{error}</p>}<div className="flex items-center justify-between mt-2"><span className="text-[10px] muted">الحفظ يستبدل كل الروابط دفعة واحدة — راجعها قبل الاعتماد.</span><button className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : <Check size={16} />}حفظ روابط الحسابات</button></div></form></div>;
}

type VerifyUser = Snapshot['users'][number] & { verifiedByName?: string | null };
function VerifyDialog({ user, onClose }: { user: VerifyUser; onClose: () => void }) {
  const { data, act } = useApp();
  const already = Boolean(user.verified);
  const [mode, setMode] = useState<'grant' | 'revoke'>(already ? 'revoke' : 'grant');
  const [level, setLevel] = useState<VerifyLevel>(user.role === 'super' ? 'gold' : user.badge === 'referee' ? 'red' : user.badge === 'player' ? 'blue' : 'mint');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const levels: [VerifyLevel, string, string][] = [['blue', 'لاعب موثّق', 'أزرق — للاعبين وأعضاء الرابطة'], ['gold', 'شخصية رسمية', 'ذهبي — رئيس رابطة / مالك المنصة'], ['red', 'حكم معتمد', 'أحمر — للتحكيم الرسمي'], ['mint', 'حساب رسمي', 'أخضر — حساب إعلامي/رسمي للنادي']];
  const tooShort = note.trim().length < 10;
  return <Modal title="التوثيق الرسمي — إصدارcredential من إدارة المنار" onClose={onClose}>
    <div className="flex items-center gap-3 p-3 rounded-lg bg-[#0f1c22] border border-slate-600/40 mb-5">
      <span className="avatar !w-11 !h-11 overflow-hidden">{user.avatar ? <img src={user.avatar} alt="" className="w-full h-full object-cover" /> : user.name[0]}</span>
      <div className="flex-1 min-w-0"><b className="text-xs block">{user.name}</b><span className="text-[10px] muted" dir="ltr">@{user.username} · {user.email}</span></div>
      {already ? <span className="badge badge-green">موثّق حالياً</span> : <span className="badge badge-muted">غير موثّق</span>}
    </div>
    {already && user.verifiedAt ? <div className="text-[10px] muted leading-6 mb-4 p-3 rounded-lg border border-slate-600/30 bg-[#14262a]">
      آخر إصدار: {new Date(user.verifiedAt).toLocaleDateString('ar-IQ', { day: 'numeric', month: 'long', year: 'numeric' })}{user.verifiedByName ? ` · بواسطة ${user.verifiedByName}` : ''}{user.verifiedNote ? ` · السبب: ${user.verifiedNote}` : ''}
    </div> : null}
    <div className="tabs mb-4">
      <button className={`tab ${mode === 'grant' ? 'active' : ''}`} onClick={() => setMode('grant')}>إصدار / تجديد التوثيق</button>
      {already && <button className={`tab ${mode === 'revoke' ? 'active' : ''}`} onClick={() => setMode('revoke')}>سحب التوثيق</button>}
    </div>
    {mode === 'grant' && <div className="mb-4">
      <span className="text-xs font-bold block mb-2">مستوى الشارة</span>
      <div className="vlevel-row">{levels.map(([key, label, desc]) => <button type="button" key={key} className={`vlevel ${level === key ? 'on' : ''}`} onClick={() => setLevel(key)}><VerifyMark level={key} size={18} /><span><b className="text-[11px] block">{label}</b><span className="text-[9px] muted">{desc}</span></span></button>)}</div>
    </div>}
    <FormField label={mode === 'grant' ? 'سبب التوثيق الرسمي (يُسجَّل في ملف العضو ويظهر للجمهور)' : 'سبب سحب التوثيق'} full>
      <textarea className="input" rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder={mode === 'grant' ? 'مثال: تحققنا من هويته كلاعب مسجّل في فريق المنار لموسم 2026' : 'مثال: انتهى عقده مع الفريق، سُحب التوثيق حتى إشعار آخر'} />
    </FormField>
    <p className={`text-[10px] mt-2 ${tooShort ? 'text-red-300' : 'muted'}`}>{tooShort ? `اكتب ${10 - note.trim().length} حرفاً على الأقل — السجل الرسمي لا يقبل سبباً مقتضباً.` : 'يصل إشعار للعضو بالسبب والمُوثِّق والتاريخ، ويبقى مسجلاً في ملفه.'}</p>
    <div className="form-actions">
      <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
      <button className={`btn ${mode === 'grant' ? 'btn-primary' : 'btn-danger'}`} disabled={busy || tooShort} onClick={async () => { setBusy(true); const r = await act('admin.verify', { userId: user.id, verified: mode === 'grant', level, note }); setBusy(false); if (r) onClose(); }}>
        {busy ? <Spinner /> : <BadgeCheck size={15} />}{mode === 'grant' ? 'إصدار التوثيق' : 'سحب التوثيق'}
      </button>
    </div>
  </Modal>;
}

function PermissionsPanel() {
  const { data, act } = useApp();
  const members = data.users.length ? data.users : data.profiles;
  const [selected, setSelected] = useState<number | null>(members[0]?.id ?? null);
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  const [badge, setBadge] = useState(''); const [badgeTeam, setBadgeTeam] = useState<number | 0>(0); const [verified, setVerified] = useState(false);
  const current = members.find(m => m.id === selected) as (typeof members[number] & { permissions?: Record<string, boolean>; badge?: string; verified?: boolean; badgeTeamId?: number | null }) | undefined;
  const chosen = [...new Set([...Object.keys(current?.permissions || {}), ...Object.keys(perms)].filter(k => (perms[k] !== undefined ? perms[k] : current?.permissions?.[k])))];
  return <div className="detail-grid" key={`perm-${selected ?? 'none'}`}>
    <div className="panel">
      <div className="panel-head"><h2 className="panel-title"><Users size={17} className="mint" />اختر العضو</h2><span className="text-[10px] muted">{members.length} عضو</span></div>
      <div className="max-h-[520px] overflow-auto people-list">{members.map(m => { const mp = m as typeof m & { badge?: string; verified?: boolean }; return <button key={m.id} className={`chat-row ${selected === m.id ? 'active' : ''}`} onClick={() => setSelected(m.id)}>
        <span className="avatar !w-9 !h-9 shrink-0">{mp.name[0]}</span>
        <span className="nm"><b>{mp.name}{mp.verified && <VerifyMark level={mp.badge === 'league_president' || mp.role === 'super' ? 'gold' : mp.badge === 'referee' ? 'red' : 'blue'} size={13} />}</b>
          <span>{BADGES[mp.badge as keyof typeof BADGES]?.label ? `شارة: ${BADGES[mp.badge as keyof typeof BADGES].label} · ` : ''}{Object.values((m as { permissions?: Record<string, boolean> }).permissions || {}).filter(Boolean).length} صلاحية</span></span>
      </button>; })}</div>
    </div>
    <div className="flex flex-col gap-5">
      <div className="panel p-5">
        <h3 className="text-sm mb-1">قوالب جاهزة</h3><p className="text-[10px] muted mb-3">اضغط ليُسنَد الدور بكل صلاحياته وشارته، ثم عدّل ما تشاء.</p>
        <div className="flex flex-wrap gap-2">{ROLE_PRESETS.map(r => <button key={r.id} className="type-chip" disabled={!selected} onClick={() => selected && act('admin.preset', { userId: selected, presetId: r.id, badgeTeamId: badgeTeam || undefined })}><span aria-hidden>{BADGES[r.badge as keyof typeof BADGES]?.Icon}</span>{r.label}</button>)}</div>
      </div>
      <div className="panel p-5">
        <h3 className="text-sm mb-3">الشارة وهوية العضو</h3>
        <div className="form-grid">
          <FormField label="نوع الشارة"><select className="input" value={badge} onChange={e => setBadge(e.target.value)}><option value="">بدون شارة</option>{Object.entries(BADGES).map(([k, v]) => <option key={k} value={k}>{v.Icon} {v.label}</option>)}</select></FormField>
          <FormField label="الفريق المرتبط بالشارة" hint="يظهر مثل: لاعب · المنار"><select className="input" value={badgeTeam} onChange={e => setBadgeTeam(Number(e.target.value))}><option value={0}>بدون فريق</option>{data.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></FormField>
          <label className="flex items-center gap-2 text-xs full"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />علامة التوثيق المتدرجة (تُختار تلقائياً حسب الشارة)</label>
        </div>
        <div className="flex items-center gap-3 mt-4 p-3 rounded-lg bg-[#14262a] border border-slate-600/40">
          <span className="text-xs">المعاينة:</span><b className="text-sm flex items-center gap-1.5">{current ? (current as { name: string }).name : 'اسم العضو'}
            {verified && <VerifyMark level={badge === 'league_president' ? 'gold' : badge === 'referee' ? 'red' : 'blue'} size={15} />}
            {badge && <span className={`user-badge ${BADGES[badge as keyof typeof BADGES].className}`}>{BADGES[badge as keyof typeof BADGES].Icon} {BADGES[badge as keyof typeof BADGES].label}{Boolean(badgeTeam) && ` · ${data.teams.find(t => t.id === badgeTeam)?.name}`}</span>}
          </b>
        </div>
        <button className="btn btn-primary btn-sm mt-4" disabled={!selected} onClick={() => selected && act('admin.badge', { userId: selected, badge, badgeTeamId: badgeTeam || undefined, verified })}><BadgeCheck size={14} />حفظ الشارة</button>
      </div>
      <div className="panel p-5">
        <div className="flex items-center justify-between mb-3"><h3 className="text-sm">الصلاحيات التفصيلية</h3><span className="badge badge-green">{chosen.length} مفعّلة</span></div>
        <div className="flex flex-col gap-5">{PERMISSION_GROUPS.map(group => <div key={group.title}>
          <b className="text-[11px] block mb-1">{group.title}</b><span className="text-[10px] muted block mb-2">{group.hint}</span>
          <div className="grid sm:grid-cols-2 gap-2">{group.items.map(item => <label key={item.key} className={`perm-row ${perms[item.key] ? 'on' : ''}`} title={item.desc}>
            <input type="checkbox" checked={Boolean(perms[item.key])} onChange={e => setPerms(v => ({ ...v, [item.key]: e.target.checked }))} />
            <span><b className="text-[11px] block">{item.label}</b><span className="text-[9px] muted leading-5 block">{item.desc}</span></span>
          </label>)}</div>
        </div>)}</div>
        <div className="flex gap-2 mt-5 flex-wrap">
          <button className="btn btn-primary btn-sm" disabled={!selected} onClick={() => selected && act('admin.permissions', { userId: selected, ...perms })}><Save size={14} />حفظ الصلاحيات</button>
          <button className="btn btn-ghost btn-sm" disabled={!selected} onClick={() => selected && act('admin.permissions', { userId: selected, ...Object.fromEntries(PERMISSION_GROUPS.flatMap(g => g.items).map(i => [i.key, false])) as Record<string, boolean> })}>إلغاء الكل</button>
          <span className="text-[10px] muted self-center mr-auto">التحقق يتم في الخادم قبل أي إجراء — وليس بإخفاء الأزرار فقط.</span>
        </div>
      </div>
    </div>
  </div>;
}

function BrandingPanel() {
  const { data, act, notify } = useApp();
  const b = resolveBranding(data.branding);
  const [v, setV] = useState<Record<string, string>>(() => ({
    ...BRAND_DEFAULTS, ...b, siteName: b.siteName, siteNameEn: b.siteNameEn || 'المنار الرياضية', tagline: b.tagline || '', footerText: b.footerText || '',
    contact: b.contact || '', onboardingWelcome: b.onboardingWelcome || '', onboardingTagline: b.onboardingTagline || '',
    primary: b.primary || '#78dfab', secondary: b.secondary || '#e9ce83', background: b.background || '#101c23', panel: b.panel || '#19272e', accent: b.accent || '#e9ce83', themeColor: b.themeColor || '#101c23',
    logo: b.logo || '', favicon: b.favicon || '', thumbnail: b.thumbnail || '', ogImage: b.ogImage || '', homeTitle: b.homeTitle, heroSubtitle: b.heroSubtitle,
  }));
  const [compressing, setCompressing] = useState<string | null>(null);
  const [compressionNotes, setCompressionNotes] = useState<Record<string, string>>({});
  const set = (key: string, value: string) => setV(old => ({ ...old, [key]: value }));
  async function upload(key: string, file?: File) {
    if (!file) return;
    setCompressing(key);
    try {
      const result = await compressImage(file);
      set(key, await uploadPreparedImage(result, file.name));
      const saved = Math.max(0, Math.round((1 - result.compressedBytes / Math.max(1, result.originalBytes)) * 100));
      setCompressionNotes(old => ({ ...old, [key]: `${formatFileSize(result.originalBytes)} ← ${formatFileSize(result.compressedBytes)}${saved > 0 ? ` · توفير ${saved}٪` : ''}` }));
      notify('تم ضغط الصورة وتجهيزها — اضغط «حفظ ونشر الهوية» لتطبيقها');
    } catch (e) { notify((e as Error).message, true); }
    finally { setCompressing(null); }
  }
  const uploaders: [string, string, string][] = [['logo', 'شعار المنصة', 'يفضّل PNG أو WebP بخلفية شفافة'], ['favicon', 'أيقونة المتصفح (Favicon)', 'يفضّل شعار مربع وواضح'], ['thumbnail', 'أيقونة التثبيت PWA', 'شعار مربع يظهر عند إضافة الموقع للهاتف'], ['ogImage', 'صورة المشاركة (OG)', 'يفضّل صورة أفقية للمشاركة']];
  return <div className="flex flex-col gap-5">
    <div className="panel p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div><h2 className="panel-title"><Palette size={18} className="mint" />تخصيص الموقع العام</h2><p className="text-[11px] muted mt-1 leading-7">غيّر الهوية كاملة من هنا: الاسم، الشعار، الألوان، النصوص، ومعلومات التواصل — يطبَّق فوراً على كل الصفحات بدون كود.</p></div>
        <div className="flex gap-2"><button className="btn btn-secondary btn-sm" onClick={() => setV(old => ({ ...old, ...BRAND_DEFAULTS, primary: '#78dfab', secondary: '#e9ce83', background: '#101c23', panel: '#19272e' }))}>استعادة الهوية الافتراضية</button>
          <button className="btn btn-primary btn-sm" onClick={async () => { const payload: Record<string, string> = {}; for (const [k, val] of Object.entries(v)) payload[`brand_${k}`] = val; await act('branding.save', payload); }}><Save size={14} />حفظ ونشر الهوية</button></div>
      </div>
      <div className="form-grid">
        <FormField label="اسم الموقع"><input className="input" value={v.siteName} onChange={e => set('siteName', e.target.value)} maxLength={60} /></FormField>
        <FormField label="الاسم بالإنجليزية (يظهر تحت الشعار)"><input className="input" dir="ltr" value={v.siteNameEn} onChange={e => set('siteNameEn', e.target.value)} maxLength={60} /></FormField>
        <FormField label="شعار نصي قصير (تحت الاسم/الفوتر)"><input className="input" value={v.tagline} onChange={e => set('tagline', e.target.value)} placeholder="كرة شعبية. شغف حقيقي." maxLength={80} /></FormField>
        <FormField label="نص الفوتر"><input className="input" value={v.footerText} onChange={e => set('footerText', e.target.value)} placeholder="© 2026 منصة المنار الرياضية — المنار" maxLength={120} /></FormField>
        <FormField label="معلومات التواصل"><input className="input" dir="ltr" value={v.contact} onChange={e => set('contact', e.target.value)} placeholder="البريد الإلكتروني أو رابط التواصل" maxLength={120} /></FormField>
        <FormField label="عنوان ترحيبي مخصص (اختياري)"><input className="input" value={v.onboardingWelcome} onChange={e => set('onboardingWelcome', e.target.value)} placeholder="أهلاً بك في مدرّج المنار" maxLength={90} /></FormField>
        <FormField label="سطر التعريف في شاشة الترحيب"><input className="input" value={v.onboardingTagline} onChange={e => set('onboardingTagline', e.target.value)} placeholder="منصة الفرق الشعبية في المنار" maxLength={90} /></FormField>
        <FormField label="نص الصفحة الرئيسية الكبير"><input className="input" value={v.homeTitle} onChange={e => set('homeTitle', e.target.value)} placeholder="الكرة إلنا. والملعب يجمعنا." maxLength={90} /></FormField>

        <FormField label="وصف المنصة"><textarea className="input" value={v.description} onChange={e => set('description', e.target.value)} maxLength={500} rows={3} /></FormField>
        <FormField label="الموقع الجغرافي"><input className="input" value={v.location} onChange={e => set('location', e.target.value)} maxLength={120} /></FormField>
        <FormField label="السطر العلوي في الرئيسية"><input className="input" value={v.homeEyebrow} onChange={e => set('homeEyebrow', e.target.value)} maxLength={90} /></FormField>
        <FormField label="النص التعريفي في الرئيسية"><textarea className="input" value={v.heroSubtitle} onChange={e => set('heroSubtitle', e.target.value)} maxLength={250} rows={2} /></FormField>
        <FormField label="عنوان صفحة من نحن"><input className="input" value={v.aboutTitle} onChange={e => set('aboutTitle', e.target.value)} maxLength={90} /></FormField>
        <FormField label="مقدمة صفحة من نحن"><textarea className="input" value={v.aboutIntro} onChange={e => set('aboutIntro', e.target.value)} maxLength={500} rows={2} /></FormField>
        <FormField label="نبذة عن المنصة" full><textarea className="input" value={v.aboutBody} onChange={e => set('aboutBody', e.target.value)} maxLength={4000} rows={5} /></FormField>
        <FormField label="اسم استوديو التصميم"><input className="input" value={v.studioName} onChange={e => set('studioName', e.target.value)} maxLength={60} /></FormField>
        <FormField label="عبارة توقيت المباريات"><input className="input" value={v.timeZoneLabel} onChange={e => set('timeZoneLabel', e.target.value)} maxLength={60} /></FormField>
        <FormField label="عنوان قائمة الهدافين"><input className="input" value={v.scorersTitle} onChange={e => set('scorersTitle', e.target.value)} maxLength={60} /></FormField>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
        {([['primary', 'اللون الأساسي'], ['secondary', 'اللون الثانوي'], ['background', 'الخلفية'], ['panel', 'الألواح'], ['accent', 'اللمعة']] as const).map(([key, label]) => <label key={key} className="flex flex-col gap-1 text-[10px] muted"><span>{label}</span>
          <span className="flex items-center gap-2"><input className="input !p-1 !h-9" type="color" value={/^#[0-9a-f]{6}$/i.test(v[key]) ? v[key] : '#78dfab'} onChange={e => set(key, e.target.value)} /><code dir="ltr" className="text-[9px]">{v[key]}</code></span></label>)}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
        {uploaders.map(([key, label, hint]) => <div key={key} className="p-3 rounded-lg bg-[#14262a] border border-slate-600/40">
          <b className="text-[11px] block mb-2">{label}</b>
          <div className="h-20 rounded bg-[#0d1a20] border border-dashed border-slate-600/50 flex items-center justify-center overflow-hidden">{v[key] ? <img src={v[key]} alt="" className="max-h-full object-contain" style={{ background: 'transparent' }} /> : <span className="text-[10px] muted">{hint}</span>}</div>
          <label className="btn btn-ghost btn-sm w-full mt-2 cursor-pointer" aria-busy={compressing === key}>{compressing === key ? <Spinner /> : <Upload size={13} />}{compressing === key ? 'جارٍ ضغط الصورة…' : 'رفع صورة'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={compressing !== null} onChange={e => { const f = e.target.files?.[0]; e.currentTarget.value = ''; void upload(key, f); }} /></label>
          {compressionNotes[key] && <p className="text-[9px] text-emerald-500 mt-2" role="status">{compressionNotes[key]}</p>}
          {v[key] && <button className="text-[10px] text-red-300 mt-1 block" onClick={() => { set(key, ''); setCompressionNotes(old => ({ ...old, [key]: '' })); }}>إزالة</button>}
        </div>)}
      </div>
      <p className="text-[10px] muted mt-4 leading-6">ملاحظة تقنية: تُحفظ الشعارات وصور PWA في التخزين السحابي وتُحفظ روابطها مع إعدادات الموقع؛ وتُستخدم في الاستوديو والتصدير (بما فيها العلامة المائية «{v.siteName || 'منصة المنار الرياضية'}»).</p>
    </div>
    <div className="panel p-6">
      <h3 className="text-sm mb-4">معاينة حيّة</h3>
      <div className="flex flex-wrap gap-6 items-center">
        <div className="flex items-center gap-3 p-4 rounded-xl border" style={{ borderColor: v.primary + '55', background: v.background }}>
          <img src={v.logo || '/icon.svg'} alt="" className="w-11 h-12 object-contain" style={{ background: 'transparent' }} />
          <div><div className="text-xl font-black" style={{ color: v.primary }}>{v.siteName || 'منصة المنار الرياضية'}</div><div className="text-[8px] tracking-[.18em]" style={{ color: v.muted || '#90a69e' }}>{v.siteNameEn}</div></div>
        </div>
        <div className="flex items-center gap-2 text-xs">زر تجريبي <button className="btn btn-sm" style={{ background: v.primary, color: '#10231b' }}>اضغط</button></div>
        <div className="flex items-center gap-2"><VerifyMark level="gold" size={18} /><span className="text-xs">شارة رئيس الرابطة</span></div>
      </div>
    </div>
  </div>;
}

function DeveloperControl() {
  const { data, act } = useApp();
  const [part, setPart] = useState<'moderation' | 'perms' | 'users' | 'announcements' | 'interface' | 'branding'>('moderation');
  const [text, setText] = useState(''); const [tone, setTone] = useState('gold');
  const [contactId, setContactId] = useState<number | null>(null); const [contactText, setContactText] = useState('');
  const [verifyTarget, setVerifyTarget] = useState<(typeof data.users)[number] | null>(null);
  const [labels, setLabels] = useState<Record<string, string>>(() => ({ ...(data.labels || {}) }));
  const [flags, setFlags] = useState(() => ({ posts: data.moderation?.posts ?? false, stories: data.moderation?.stories ?? false, comments: data.moderation?.comments ?? true, allowPosts: data.moderation?.allowPosts ?? true, allowComments: data.moderation?.allowComments ?? true, allowSignup: data.moderation?.allowSignup ?? true, followerLists: data.privacy?.followerLists || 'logged' }));
  const pending = [
    ...(data.pending?.posts || []).map(x => ({ kind: 'post' as const, id: x.id, who: data.profiles.find(p => p.id === x.userId)?.name || 'عضو', text: x.body.slice(0, 90) || '(منشور وسائط)', media: x.mediaUrl })),
    ...(data.pending?.stories || []).map(x => ({ kind: 'story' as const, id: x.id, who: data.profiles.find(p => p.id === x.userId)?.name || 'عضو', text: x.caption || '(ستوري)', media: x.url })),
    ...(data.pending?.comments || []).map(x => ({ kind: 'comment' as const, id: x.id, who: x.name, text: x.body.slice(0, 90), media: x.mediaUrl })),
  ];
  const navKeys: [string, string][] = [['matches', 'المباريات'], ['teams', 'الفرق الشعبية'], ['tournaments', 'البطولات'], ['standings', 'جدول الترتيب'], ['statistics', 'الإحصاءات'], ['news', 'الأخبار'], ['polls', 'استفتاءات الجماهير'], ['social', 'الساحة'], ['chat', 'الرسائل'], ['people', 'الأصدقاء والمتابعون'], ['archive', 'أرشيف المواسم'], ['about', 'من نحن']];
  return <div className="flex flex-col gap-5">
    <div className="tabs">{([['moderation', 'قائمة المراجعة'], ['perms', 'الصلاحيات والمميزات'], ['users', 'إدارة الأعضاء'], ['announcements', 'الإعلانات العلنية'], ['interface', 'أسماء الواجهة والخصوصية'], ['branding', 'تخصيص الموقع العام']] as const).map(([k, label]) => <button key={k} className={`tab ${part === k ? 'active' : ''}`} onClick={() => setPart(k as 'moderation')}>{label}{k === 'moderation' && pending.length ? ` (${pending.length})` : ''}</button>)}</div>

    {part === 'moderation' && <div className="panel"><div className="panel-head"><h2 className="panel-title"><ShieldCheck size={17} className="mint" />كل ما ينتظر موافقتك</h2><span className="text-[10px] muted">منشورات · ستوريات · تعليقات</span></div>
      {pending.length ? pending.map(item => <div key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center gap-3 p-4 border-t border-slate-600/30">
        <span className={`badge ${item.kind === 'comment' ? 'badge-muted' : item.kind === 'story' ? 'badge-gold' : 'badge-green'}`}>{item.kind === 'post' ? 'منشور' : item.kind === 'story' ? 'ستوري' : 'تعليق'}</span>
        <div className="flex-1 min-w-40"><b className="text-xs">{item.who}</b><p className="text-[11px] muted mt-1 leading-6">{item.text}</p>{item.media && <img src={item.media} alt="" className="mt-2 max-h-24 rounded object-cover" />}</div>
        <div className="flex gap-2">
          {item.kind === 'post' && <><button className="btn btn-primary btn-sm" onClick={() => act('post.moderate', { id: item.id, status: 'approved' })}><Check size={13} />اعتماد</button><button className="btn btn-danger btn-sm" onClick={() => act('post.moderate', { id: item.id, status: 'rejected' })}>رفض</button></>}
          {item.kind === 'story' && <><button className="btn btn-primary btn-sm" onClick={() => act('story.archive', { id: item.id, archived: false })}><Check size={13} />اعتماد</button><button className="btn btn-danger btn-sm" onClick={() => act('story.delete', { id: item.id })}>حذف</button></>}
          {item.kind === 'comment' && <><button className="btn btn-primary btn-sm" onClick={() => act('comment.moderate', { id: item.id, status: 'approved' })}><Check size={13} />اعتماد</button><button className="btn btn-danger btn-sm" onClick={() => act('comment.delete', { id: item.id })}>حذف</button></>}
        </div></div>) : <EmptyState title="لا شيء بانتظار المراجعة" description="الساحة نظيفة — استمتع بجولة هادئة." />}
      <div className="p-4 border-t border-slate-600/30 flex flex-wrap gap-5 text-[11px] items-center">
        <span className="w-full gold font-bold">مدة الشوط (دقيقة)</span><HalfMinutes /><span className="w-full gold font-bold">تشغيل الخصائص</span>{([['allowPosts', 'السماح بنشر المنشورات'], ['allowComments', 'السماح بالتعليقات'], ['allowSignup', 'السماح بإنشاء حسابات جديدة']] as const).map(([k, label]) => <label key={k} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={Boolean(flags[k])} onChange={e => setFlags(v => ({ ...v, [k]: e.target.checked }))} />{label}</label>)}<span className="w-full gold font-bold mt-2">المراجعة قبل الظهور</span>{([['posts', 'مراجعة المنشورات'], ['stories', 'مراجعة الستوري'], ['comments', 'مراجعة التعليقات']] as const).map(([k, label]) => <label key={k} className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={Boolean(flags[k])} onChange={e => setFlags(v => ({ ...v, [k]: e.target.checked }))} />{label}</label>)}
        <button className="btn btn-secondary btn-sm mr-auto" onClick={() => act('settings.save', { moderatePosts: flags.posts, moderateStories: flags.stories, moderateComments: flags.comments, allowPosts: flags.allowPosts, allowComments: flags.allowComments, allowSignup: flags.allowSignup, followerLists: flags.followerLists })}><Save size={13} />حفظ الإعدادات</button>
      </div></div>}

    {part === 'perms' && <PermissionsPanel />}
    {part === 'branding' && <BrandingPanel />}
    {part === 'users' && <div className="panel"><div className="panel-head"><h2 className="panel-title"><Users size={17} className="mint" />التحكم الكامل بالأعضاء</h2><span className="text-[10px] muted">{data.profiles.length} حساب</span></div>
      <div className="table-wrap"><table className="admin-table"><thead><tr><th>العضو</th><th>الدور</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>
        {data.users.length ? data.users.map(u => <tr key={u.id}><td><div className="flex items-center gap-3"><span className="avatar !w-8 !h-8 overflow-hidden">{u.avatar ? <img src={u.avatar} alt="" className="w-full h-full object-cover" /> : u.name[0]}</span><div><b className="text-xs">{u.name}</b><span className="block text-[10px] muted" dir="ltr">@{u.username} · {u.email}</span></div></div></td>
          <td className="text-[11px]">{u.role === 'super' ? 'المالك' : u.role === 'team' ? 'إداري فريق' : u.role === 'referee' ? 'حكم' : 'مشجع'}</td>
          <td><div className="flex gap-1 flex-wrap">{u.verified && <span className="badge badge-green">موثّق</span>}{u.banned && <span className="badge badge-red">موقوف</span>}{u.restrictedUntil && new Date(u.restrictedUntil) > new Date() && <span className="badge badge-gold">مقيّد</span>}{u.mutedUntil && new Date(u.mutedUntil) > new Date() && <span className="badge badge-muted">صامت</span>}</div></td>
          <td><div className="actions" style={{ flexWrap: 'wrap' }}>
            <button className={`btn btn-sm ${u.verified ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setVerifyTarget(u)}><BadgeCheck size={13} />{u.verified ? 'إدارة التوثيق' : 'توثيق رسمي'}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => act('admin.user', { userId: u.id, what: 'restrict', value: !(u.restrictedUntil && new Date(u.restrictedUntil) > new Date()) })}>{u.restrictedUntil && new Date(u.restrictedUntil) > new Date() ? 'رفع التقييد' : 'تقييد 7 أيام'}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => act('admin.user', { userId: u.id, what: 'mute', value: !(u.mutedUntil && new Date(u.mutedUntil) > new Date()) })}>{u.mutedUntil && new Date(u.mutedUntil) > new Date() ? 'رفع الصمت' : 'كتم 24 ساعة'}</button>
            <button className={`btn btn-sm ${u.banned ? 'btn-primary' : 'btn-danger'}`} onClick={() => act('admin.user', { userId: u.id, what: 'ban', value: !u.banned })}>{u.banned ? 'رفع الإيقاف' : 'إيقاف'}</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setContactId(u.id); setContactText(''); }}><Send size={13} />مراسلة</button>
            {u.role !== 'super' && <button className="icon-btn !w-7 !h-7" aria-label="حذف العضو" onClick={() => { if (window.confirm(`حذف «${u.name}» نهائياً مع منشوراته وتعليقاته ورسائله؟`)) act('admin.user', { userId: u.id, what: 'delete' }); }}><Trash2 size={13} /></button>}
          </div></td></tr>) : data.profiles.map(u => <tr key={u.id}><td><b className="text-xs">{u.name}</b></td><td colSpan={3} className="text-[10px] muted">سجّل الدخول بحساب المدير لعرض البريد والإجراءات الكاملة.</td></tr>)}
      </tbody></table></div>
      {verifyTarget && <VerifyDialog user={verifyTarget} onClose={() => setVerifyTarget(null)} />}
      {contactId !== null && <div className="m-4 p-4 rounded-lg bg-[#14262a] border border-mint/25"><h3 className="text-xs mb-3">مراسلة مباشرة للعضو</h3><textarea className="input" rows={2} value={contactText} onChange={e => setContactText(e.target.value)} placeholder="اكتب رسالتك — تصله في إشعاراته وصندوق رسائله…" /><div className="flex gap-2 mt-3"><button className="btn btn-primary btn-sm" disabled={!contactText.trim()} onClick={async () => { const r = await act('admin.contact', { userId: contactId, text: contactText }); if (r) { setContactId(null); setContactText(''); } }}><Send size={13} />إرسال</button><button className="btn btn-ghost btn-sm" onClick={() => setContactId(null)}>إلغاء</button></div></div>}
    </div>}

    {part === 'announcements' && <div className="detail-grid"><div className="panel p-6"><h2 className="panel-title mb-3"><Newspaper size={17} className="gold" />شريط إعلاني في الرئيسية</h2><p className="text-[11px] muted leading-7 mb-4">يظهر أعلى الصفحة الرئيسية لكل الزوار — استخدمه لإطلاق بطولة أو تنبيه جمهور أو إعلان موعد الجمعية.</p><textarea className="input" rows={3} maxLength={500} value={text} onChange={e => setText(e.target.value)} placeholder="مثال: فتح باب التسجيل في كأس الشهيد — آخر موعد الخميس" /><div className="flex gap-2 mt-3 items-center"><select className="input !w-auto" value={tone} onChange={e => setTone(e.target.value)} aria-label="لون الشريط"><option value="gold">ذهبي</option><option value="mint">أخضر</option></select><button className="btn btn-primary btn-sm" disabled={!text.trim()} onClick={async () => { const r = await act('announcement.save', { text, tone }); if (r) setText(''); }}><Save size={14} />نشر الإعلان</button></div></div>
      <div className="panel p-6"><h3 className="text-sm mb-3">الإعلانات الحالية</h3>{data.announcements.length ? data.announcements.map(a => <div key={a.id} className="flex items-start gap-3 py-3 border-b border-slate-600/30 last:border-0"><Megaphone size={16} className="gold mt-1 shrink-0" /><p className="text-[11px] leading-7 flex-1">{a.text}</p>{a.active ? <button className="btn btn-ghost btn-sm" onClick={() => act('announcement.save', { id: a.id, active: false })}>إخفاء</button> : <button className="btn btn-secondary btn-sm" onClick={() => act('announcement.save', { id: a.id, active: true })}>إظهار</button>}<button className="icon-btn !w-7 !h-7" aria-label="حذف الإعلان" onClick={() => act('announcement.save', { id: a.id })}><Trash2 size={13} /></button></div>) : <p className="text-[11px] muted">لا إعلانات منشورة الآن.</p>}</div></div>}

    {part === 'interface' && <div className="detail-grid">
      <div className="panel p-6">
        <h2 className="panel-title mb-4"><Palette size={17} className="mint" />التحكم بظهور التبويبات وأسمائها للجمهور</h2>
        <p className="text-[11px] muted leading-6 mb-4">فعّل أو عطّل التبويبات التي تود إظهارها لجمهور المنار في القائمة والتنقل السفلي:</p>
        <div className="space-y-3">
          {navKeys.map(([key, def]) => {
            const isHidden = labels[`hide_${key}`] === '1';
            return (
              <div key={key} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-700/50 bg-slate-900/40">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id={`toggle-${key}`}
                    checked={!isHidden}
                    onChange={e => setLabels(v => ({ ...v, [`hide_${key}`]: e.target.checked ? '0' : '1' }))}
                    className="w-4 h-4 accent-mint cursor-pointer"
                  />
                  <label htmlFor={`toggle-${key}`} className="text-xs font-bold cursor-pointer">
                    {def} {!isHidden ? <span className="text-[10px] text-mint mr-1">● معروض</span> : <span className="text-[10px] text-red-400 mr-1">✕ مخفي عن الجمهور</span>}
                  </label>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <span className="text-[10px] muted shrink-0">تغيير الاسم:</span>
                  <input
                    className="input !py-1 !text-xs !w-44"
                    value={labels[key] || ''}
                    placeholder={def}
                    onChange={e => setLabels(v => ({ ...v, [key]: e.target.value }))}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <button
          className="btn btn-primary mt-5"
          onClick={() => act('settings.save', {
            ...Object.fromEntries(navKeys.map(([k]) => [`label_${k}`, labels[k] || ''])),
            ...Object.fromEntries(navKeys.map(([k]) => [`hide_${k}`, labels[`hide_${k}`] || '0'])),
            moderatePosts: flags.posts,
            moderateStories: flags.stories,
            moderateComments: flags.comments,
            allowPosts: flags.allowPosts,
            allowComments: flags.allowComments,
            allowSignup: flags.allowSignup,
            followerLists: flags.followerLists,
          })}
        >
          <Save size={15} />حفظ إعدادات التبويبات والظهور
        </button>
      </div>

      <div className="panel p-6">
        <h2 className="panel-title mb-4"><Lock size={17} className="gold" />خصوصية قوائم الأعضاء</h2>
        <div className="flex flex-col gap-3">
          {([['logged', 'للأعضاء المسجّلين فقط', 'يشاهد الأعضاء قوائم بعضهم، والزائر لا شيء.'], ['public', 'للجميع', 'أي شخص يرى قوائم المتابعين والأصدقاء.'], ['self', 'لصاحب الحساب فقط', 'قفل تام لقوائم المتابعين والأصدقاء.']] as const).map(([v, label, hint]) => (
            <label key={v} className={`flex gap-3 items-start p-3 rounded-lg border cursor-pointer ${flags.followerLists === v ? 'border-mint bg-mint/5' : 'border-slate-600/40'}`}>
              <input type="radio" name="fl" checked={flags.followerLists === v} onChange={() => setFlags(st => ({ ...st, followerLists: v }))} />
              <span><b className="text-xs">{label}</b><span className="block text-[10px] muted mt-1">{hint}</span></span>
            </label>
          ))}
        </div>
        <button className="btn btn-secondary w-full mt-4" onClick={() => act('settings.save', { moderatePosts: flags.posts, moderateStories: flags.stories, moderateComments: flags.comments, allowPosts: flags.allowPosts, allowComments: flags.allowComments, allowSignup: flags.allowSignup, followerLists: flags.followerLists })}><Save size={14} />حفظ إعدادات الخصوصية</button>
      </div>
    </div>}
  </div>;
}

export function DashboardView({ teamMode = false }: { teamMode?: boolean }) {
  const { data, act, openForm, openLogin, remove, notify } = useApp(); const me = data.me; const [tab, setTab] = useState('overview'); const [teamFilter, setTeamFilter] = useState('all'); const [inviteTeam, setInviteTeam] = useState(data.teams[0]?.id); const [newInvite, setNewInvite] = useState(''); const [busy, setBusy] = useState(false); const [origin, setOrigin] = useState(''); const [selectedMatch, setSelectedMatch] = useState<number | null>(null);
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const hasAnyPerm = Boolean(me && Object.values(me.permissions || {}).some(Boolean));
  const teamPanelBlocked = teamMode && (!me || (me.role !== 'team' && !(me.role === 'super' && me.teamId)));
  if (!me || teamPanelBlocked || (!teamMode && me.role !== 'super' && !hasAnyPerm)) return <div className="panel max-w-xl mx-auto my-12 p-10 text-center"><div className="w-20 h-20 mx-auto bg-mint/10 rounded-full flex items-center justify-center mint mb-6"><LockKeyhole size={35} strokeWidth={1.4} /></div><h1 className="text-2xl">مساحة أصحاب الصلاحية</h1><p className="muted text-sm leading-8 mt-4">{teamMode ? 'هذه اللوحة مخصصة لإداري الفرق. ادخل بحساب فريقك، أو استخدم حساب إداري المنار التجريبي.' : 'لوحة المالك لإدارة البطولة والفرق والنتائج. يمكنك استكشافها باستخدام حساب حسن التجريبي.'}</p><div className="flex justify-center gap-3 mt-7"><button className="btn btn-primary" onClick={openLogin}><ShieldCheck size={17} />تسجيل الدخول</button><Link href="/" className="btn btn-ghost">العودة للملاعب</Link></div>{me && <p className="text-xs gold mt-5">حسابك الحالي لا يملك صلاحية هذه اللوحة. {me.role === 'team' ? <Link href="/team-admin" className="underline">انتقل إلى لوحة فريقك</Link> : <Link href="/admin" className="underline">لوحة مدير المنصة</Link>}</p>}</div>;
  const ownTeam = data.teams.find(t => t.id === me.teamId); const players = teamMode && me.teamId ? playersForSquad(data, me.teamId) : data.players; const ownMatches = data.matches.filter(m => !teamMode || m.homeId === me.teamId || m.awayId === me.teamId); const ownNews = data.news.filter(n => !teamMode || n.teamId === me.teamId);
  const can = (key: string) => me.role === 'super' || Boolean(me.permissions?.[key]);
  const TAB_PERMS: Record<string, string | string[]> = { teams: 'canManageTeams', players: ['canManagePlayers', 'canManageTeams'], matches: 'canEditMatches', tournaments: 'canManageTournaments', referees: ['canManageTournaments', 'canVerifyUsers'], news: 'canPublishNews', polls: ['canPublishNews', 'canAccessAdmin'], comments: ['canApproveComments', 'canModeratePosts'], seasons: 'canManageTournaments', control: ['canAssignBadges', 'canVerifyUsers', 'canBanUsers', 'canCustomizeSite', 'canApproveComments', 'canPublishAnnouncements'], branding: 'canCustomizeSite', backups: 'canBackupData', invites: 'canAccessAdmin', summary: 'canAccessAdmin', notifications: 'canAccessAdmin' };
  type Tab = [string, string, typeof Shield];
  const teamTabs: Tab[] = [['overview', 'نظرة عامة', LayoutDashboard], ['players', 'لاعبو الفريق', Users], ['lineup', 'التشكيلة', Palette], ['news', 'أخبار الفريق', Newspaper], ['gallery', 'معرض الفريق', ImagePlus], ['info', 'هوية الفريق', Shield]];
  const superTabs: Tab[] = [['overview', 'نظرة عامة', LayoutDashboard], ['teams', 'الفرق', Shield], ['players', 'اللاعبون', Users], ['summary', 'الملخص الأسبوعي', Sparkles], ['matches', 'المباريات', CalendarDays], ['tournaments', 'البطولات', Trophy], ['referees', 'الحكام', Flag], ['news', 'الأخبار', Newspaper], ['polls', 'الاستفتاءات', Vote], ['comments', 'مراجعة التعليقات', MessageCircle], ['seasons', 'المواسم والأرشيف', Clock3], ['control', 'لوحة المطور', ShieldCheck], ['notifications', 'بث الإشعارات', BellRing], ['social', 'حسابات التواصل', Share2], ['backups', 'النسخ الاحتياطي', ShieldCheck], ['invites', 'الدعوات والصلاحيات', Link2]];
  const filterTabs = (list: Tab[]) => list.filter(t => { const req = TAB_PERMS[t[0]]; if (!req || me.role === 'super') return true; const keys = Array.isArray(req) ? req : [req]; return keys.some(k => can(k)); });
  const tabs: Tab[] = teamMode ? filterTabs(teamTabs) : filterTabs(superTabs);
  const stats = teamMode ? [[players.length, 'لاعب الفريق', Users], [ownMatches.filter(m => m.status === 'scheduled').length, 'مواجهة قادمة', CalendarDays], [calculateTable(data.matches, ownTeam ? [ownTeam] : [])[0]?.points || 0, 'نقاط الفريق', Trophy], [ownNews.length, 'أخبار منشورة', Newspaper]] : [[data.teams.length, 'فريق شعبي', Shield], [data.players.length, 'لاعب مسجّل', Users], [data.matches.filter(m => m.status === 'live').length, 'مباراة مباشرة', CalendarDays], [data.tournaments.length, 'بطولة', Trophy]];
  const filteredPlayers = players.filter(p => teamFilter === 'all' || playersForSquad(data, Number(teamFilter)).some(member => member.id === p.id)); const pending = data.teams.filter(t => !t.approved); const activeTournaments = data.tournaments.filter(t => t.status !== 'archived'); const teamOptions = data.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>);
  async function generateInvite() { setBusy(true); const result = await act('invite.create', { teamId: Number(inviteTeam) }); setBusy(false); if (result?.token) setNewInvite(result.token); }
  function NewSeasonForm() {
    const [name, setName] = useState(''); const [working, setWorking] = useState(false);
    return <form onSubmit={async e => { e.preventDefault(); if (!window.confirm('ستُؤرشف كل بطولات الموسم الحالي وتُفتح نسخ قادمة منها باسم الموسم الجديد. هل تطلق صافرة الموسم الجديد؟')) return; setWorking(true); const result = await act('season.start', { name }); setWorking(false); if (result) setName(''); }}><label className="field"><span>اسم الموسم الجديد</span><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={60} placeholder="موسم 2027 — صيف المنار" /></label><button className="btn btn-primary w-full mt-4" disabled={working}>{working ? <Spinner /> : <Sparkles size={16} />}أرشف الموسم الحالي وانطلق بموسم جديد</button></form>;
  }
  async function copyInvite(token: string) { try { await copyText(`${origin}/invite/${token}`); notify('تم نسخ رابط الدعوة. صلاحيته 7 أيام ولاستخدام واحد.'); } catch { notify('تعذّر النسخ التلقائي. انسخ الرابط الظاهر في الدعوة.', true); } }
  const deleteButton = (action: string, id: number, label: string) => <button className="icon-btn !w-7 !h-7 hover:!text-red-300" aria-label={label} title={label} onClick={() => remove(action, id, `${label}؟ لا يمكن التراجع عن الحذف.`)}><Trash2 size={13} /></button>;
  const editButton = (type: string, initial: Record<string, unknown>) => <button className="icon-btn !w-7 !h-7" aria-label="تعديل" title="تعديل" onClick={() => openForm(type, initial)}><Pencil size={13} /></button>;

  return <><PageHeading eyebrow={teamMode ? 'فريقك. مسؤوليتك. شغفك.' : 'أهلاً حسن، الكرة بين يديك'} title={teamMode ? `لوحة ${ownTeam?.name || 'الفريق'}` : 'لوحة مدير المنصة'} description={teamMode ? 'كل ما تحتاجه لإدارة فريقك. النتائج واعتماد المباريات من صلاحية مدير المنصة.' : 'إدارة كاملة للفرق والبطولات والمحتوى، من مكان واحد.'}><span className="badge badge-green !text-xs !px-3 !py-2"><ShieldCheck size={15} />{teamMode ? 'إداري فريق' : 'المالك · كل الصلاحيات'}</span></PageHeading><div className="dashboard-stats">{stats.map(([value, label, Icon]) => { const StatIcon = Icon as typeof Shield; return <div className="panel dashboard-stat" key={String(label)}><div><strong>{String(value)}</strong><span>{String(label)}</span></div><div className="stat-icon"><StatIcon size={23} strokeWidth={1.5} /></div></div>; })}</div><div className="tabs mb-6 border-b border-slate-600/30 pb-3">{tabs.map(([key, label, Icon]) => { const TabIcon = Icon as typeof Shield; return <button key={String(key)} className={`tab flex items-center gap-2 ${tab === key ? 'active' : ''}`} onClick={() => setTab(String(key))}><TabIcon size={15} />{String(label)}</button>; })}</div>
    {tab === 'overview' && <div className="flex flex-col gap-6"><div className="panel p-6"><h2 className="panel-title mb-5"><Sparkles size={18} className="gold" />ابدأ من هنا</h2><div className="flex flex-wrap gap-3">{teamMode ? <><button className="btn btn-primary" onClick={() => openForm('player', { teamId: me.teamId })}><Plus size={16} />إضافة لاعب</button><button className="btn btn-secondary" onClick={() => setTab('lineup')}><Palette size={16} />بناء التشكيلة</button><button className="btn btn-secondary" onClick={() => openForm('news', { teamId: me.teamId })}><Newspaper size={16} />نشر خبر</button><button className="btn btn-ghost" onClick={() => openForm('gallery', { teamId: me.teamId })}><ImagePlus size={16} />إضافة صورة أو فيديو</button></> : <><button className="btn btn-primary" onClick={() => openForm('match')}><Plus size={16} />مباراة جديدة</button><button className="btn btn-secondary" onClick={() => openForm('team')}><Shield size={16} />تسجيل فريق</button><button className="btn btn-secondary" onClick={() => openForm('tournament')}><Trophy size={16} />إنشاء بطولة</button><button className="btn btn-ghost" onClick={() => setTab('invites')}><Link2 size={16} />دعوة إداري فريق</button></>}</div></div>{!teamMode && pending.length > 0 && <div className="panel"><div className="panel-head"><h2 className="panel-title"><Clock3 size={18} className="gold" />فرق بانتظار الاعتماد</h2><span className="badge badge-gold">{pending.length}</span></div>{pending.map(t => <div key={t.id} className="flex items-center gap-4 p-5 border-t border-slate-600/30"><TeamCrest team={t} size={35} /><div className="flex-1"><strong>{t.name}</strong><p className="text-xs muted">{t.neighborhood}</p></div><button className="btn btn-primary btn-sm" onClick={() => act('team.approve', { id: t.id, approved: true })}><Check size={14} />اعتماد الفريق</button>{deleteButton('team.delete', t.id, 'حذف طلب الفريق')}</div>)}</div>}<div><div className="section-head"><h2>{teamMode ? 'المواجهة القادمة لفريقك' : 'آخر المواجهات'}</h2><Link href="/matches" className="text-link">كل المباريات<ArrowLeft size={14} /></Link></div>{teamMode ? (() => { const next = ownMatches.filter(m => m.status === 'live').sort((a, b) => a.date.localeCompare(b.date))[0] || ownMatches.filter(m => m.status === 'scheduled').sort((a, b) => a.date.localeCompare(b.date))[0]; return next ? <div className="max-w-lg"><MatchCard match={next} /></div> : <EmptyState title="لا توجد مواجهة قادمة حالياً" />; })() : <div className="match-list">{data.matches.slice(0, 3).map(m => <MatchRow key={m.id} match={m} admin />)}</div>}</div>{teamMode && <div className="panel p-5 flex gap-3"><Info size={20} className="mint shrink-0" /><p className="text-xs muted leading-7">صلاحيتك مرتبطة بفريق {ownTeam?.name} فقط. تستطيع تعديل بيانات الفريق واللاعبين ونشر الأخبار وبناء التشكيلات، لكن لا يمكنك تعديل نتائج المباريات أو بيانات فريق آخر.</p></div>}</div>}
    {tab === 'teams' && !teamMode && <div className="panel"><div className="panel-head"><h2 className="panel-title">فرق المنار</h2><button className="btn btn-primary btn-sm" onClick={() => openForm('team')}><Plus size={14} />فريق جديد</button></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>الفريق</th><th>الحي</th><th>المسؤول</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{data.teams.map(t => <tr key={t.id}><td><Link href={`/teams/${t.id}`} className="flex items-center gap-3 font-bold"><TeamCrest team={t} size={31} />{t.name}</Link></td><td>{t.neighborhood}</td><td className="muted">{t.manager}</td><td><button className={`badge ${t.approved ? 'badge-green' : 'badge-gold'}`} onClick={() => act('team.approve', { id: t.id, approved: !t.approved })}>{t.approved ? <Check size={11} /> : <Clock3 size={11} />}{t.approved ? 'معتمد · انقر للتعليق' : 'اعتماد الفريق'}</button></td><td><div className="actions">{editButton('team', { ...t, achievements: Array.isArray(t.achievements) ? t.achievements.join('\\n') : '' })}{deleteButton('team.delete', t.id, 'حذف الفريق وجميع لاعبيه')}</div></td></tr>)}</tbody></table></div></div>}
    {tab === 'players' && <div className="panel"><div className="panel-head"><h2 className="panel-title">{teamMode ? 'قائمة فريقك' : 'إدارة اللاعبين'}</h2><div className="flex gap-2 flex-wrap">{!teamMode && <select className="input !w-auto !min-h-8 !py-1" value={teamFilter} onChange={e => setTeamFilter(e.target.value)} aria-label="تصفية لاعبي الفريق"><option value="all">كل الفرق</option>{teamOptions}</select>}<button className="btn btn-primary btn-sm" onClick={() => openForm('player', { teamId: teamMode ? me.teamId : undefined })}><Plus size={14} />لاعب جديد</button><button className="btn btn-secondary btn-sm" onClick={() => openForm('playersBulk', { teamId: teamMode ? me.teamId : undefined })}><UploadCloud size={14} />إضافة قائمة (نص أو ملف)</button></div></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>اللاعب</th><th>الفريق</th><th>المركز</th><th>الرقم</th><th>العمر</th><th>الإجراءات</th></tr></thead><tbody>{filteredPlayers.map(p => <tr key={p.id}><td><Link className="font-bold hover:text-mint" href={`/players/${p.id}`}>{p.name}</Link></td><td className="muted">{data.teams.find(t => t.id === p.teamId)?.name}</td><td>{positionLabels[p.position]}</td><td className="mint">{p.number}</td><td className="muted">{p.age > 0 ? `${p.age} سنة` : '—'}</td><td><div className="actions">{editButton('player', p)}{deleteButton('player.delete', p.id, 'حذف اللاعب وبطاقته')}</div></td></tr>)}</tbody></table></div>{!filteredPlayers.length && <EmptyState title="لا يوجد لاعبون بعد" />}</div>}
    {tab === 'matches' && !teamMode && <><div className="flex justify-between mb-5"><span className="text-xs muted">{data.matches.length} مباراة مسجّلة</span><button className="btn btn-primary" onClick={() => openForm('match')}><Plus size={16} />إضافة مواجهة</button></div><div className="match-list">{data.matches.map(m => <MatchRow key={m.id} match={m} admin />)}</div></>}
    {tab === 'tournaments' && !teamMode && <><div className="panel"><div className="panel-head"><h2 className="panel-title">البطولات والجداول</h2><button className="btn btn-primary btn-sm" onClick={() => openForm('tournament')}><Plus size={14} />بطولة جديدة</button></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>البطولة</th><th>النظام</th><th>الفرق</th><th>الإجراءات</th></tr></thead><tbody>{activeTournaments.map(t => <tr key={t.id}><td><Link href={`/tournaments/${t.id}`} className="font-bold">{t.name}</Link>{t.sourceTournamentId ? <span className="block text-[9px] mint mt-1">تأهل تلقائي من: {activeTournaments.find(x => x.id === t.sourceTournamentId)?.name || data.tournaments.find(x => x.id === t.sourceTournamentId)?.name} · أول {t.qualifiers} مراكز</span> : null}</td><td>{t.format === 'league' ? 'دوري' : t.format === 'cup' ? 'كأس' : 'مجموعات'}</td><td>{t.teamIds.length}</td><td><div className="actions"><button className="btn btn-secondary btn-sm" onClick={async () => { if (window.confirm('سيستبدل هذا جدول المباريات غير المنطلقة. لا يمكن التوليد بعد بداية أي مباراة. هل تتابع؟')) await act('tournament.generate', { id: t.id }); }}><Sparkles size={12} />توليد الجدول</button>{editButton('tournament', t)}{deleteButton('tournament.delete', t.id, 'حذف البطولة ومواجهاتها')}</div></td></tr>)}</tbody></table></div></div>{(() => { const archived = data.tournaments.filter(t => t.status === 'archived'); return archived.length > 0 && <div className="panel mt-6 border-gold/25"><div className="panel-head"><h2 className="panel-title"><Trophy size={15} className="gold" />بطولات الأرشيف <span className="badge badge-gold !text-[9px]">ذكريات تحت سيطرتك</span></h2><span className="text-[10px] muted">يمكنك تعديل بياناتها أو حذفها نهائياً في أي وقت</span></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>البطولة المؤرشفة</th><th>الموسم</th><th>المباريات</th><th>الإجراءات</th></tr></thead><tbody>{archived.map(t => <tr key={t.id}><td><Link href={`/tournaments/${t.id}`} className="font-bold flex items-center gap-2"><Trophy size={14} className="gold" />{t.name}</Link><span className="block text-[9px] muted mt-1">{t.format === 'league' ? 'دوري' : t.format === 'cup' ? 'كأس' : 'مجموعات'}</span></td><td className="muted">{t.seasonLabel || t.season}</td><td>{data.matches.filter(m => m.tournamentId === t.id).length}</td><td><div className="actions"><button className="btn btn-ghost btn-sm" onClick={async () => { if (window.confirm(`إعادة «${t.name}» من الأرشيف إلى سجل البطولات المنتهية؟`)) await act('tournament.restore', { id: t.id }); }}><ArrowLeft size={12} />إرجاع من الأرشيف</button>{editButton('tournament', t)}{deleteButton('tournament.delete', t.id, 'حذف البطولة المؤرشفة نهائياً وكل مبارياتها المحفوظة')}</div></td></tr>)}</tbody></table></div></div>; })()}</>}
    {tab === 'referees' && !teamMode && <div className="panel"><div className="panel-head"><h2 className="panel-title">طاقم التحكيم ({data.referees.length})</h2><button className="btn btn-primary btn-sm" onClick={() => openForm('referee')}><Plus size={14} />إضافة حكم</button></div><div className="table-wrap"><table className="admin-table"><thead><tr><th>الحكم</th><th>الهاتف</th><th>المباريات المكلف بها</th><th>الحساب</th><th>الإجراءات</th></tr></thead><tbody>{data.referees.map(r => { const assigned = data.matches.filter(m => m.refereeId === r.id || m.referee === r.name || (Array.isArray(m.refereeNames) && m.refereeNames.includes(r.name))); return <tr key={r.id}><td><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-full overflow-hidden bg-slate-800 border border-slate-700 shrink-0"><img src={r.photo || '/placeholder.svg'} alt="" className="w-full h-full object-cover" /></div><div><strong>{r.name}</strong><span className="block text-[10px] muted">{r.badgeNumber ? `${r.badgeNumber} · ` : ''}{r.officialStatus === 'official' ? 'حكم ساحة' : r.officialStatus === 'assistant' ? 'راية' : r.officialStatus === 'var' ? 'VAR' : 'حكم'}{r.leagueName ? ` · ${r.leagueName}` : ''}</span></div></div></td><td className="muted text-xs" dir="ltr">{r.phone || 'غير مسجّل'}</td><td><details className="cursor-pointer group"><summary className="text-xs font-bold text-mint hover:underline list-none flex items-center gap-1"><span>{assigned.length} مباراة</span><span className="text-[10px] text-slate-500 group-open:rotate-180 transition">▼</span></summary><div className="mt-2 p-2.5 bg-slate-900/95 rounded-lg text-[11px] space-y-2 border border-slate-800 min-w-[235px]">{assigned.length === 0 ? <p className="text-slate-500 text-[10px]">لم يُكلف بمباريات بعد</p> : assigned.map(m => { const home = data.teams.find(t => t.id === m.homeId)?.name || 'فريق'; const away = data.teams.find(t => t.id === m.awayId)?.name || 'فريق'; const scoreOrTime = m.status === 'scheduled' ? (m.time || 'لم تبدأ') : `${m.homeScore} - ${m.awayScore}`; return <div key={m.id} className="border-b border-slate-800/80 last:border-0 pb-1.5 last:pb-0"><div className="flex items-center justify-between gap-2"><Link href={`/matches/${m.id}`} className="font-bold hover:text-mint">{home} × {away}</Link><span className="text-mint font-mono font-bold">{scoreOrTime}</span></div><div className="text-[10px] muted mt-0.5">{m.date ? arabicDate(m.date) : 'تاريخ غير محدد'} · {m.status === 'finished' ? 'منتهية' : m.status === 'live' ? 'مباشر' : 'مجدولة'}</div></div>; })}</div></details></td><td>{r.userId ? <span className="badge badge-green !text-[8px]">حساب رسمي مفعّل</span> : <span className="badge badge-muted !text-[8px]">اسمي فقط</span>}</td><td><div className="actions">{editButton('referee', r)}{deleteButton('referee.delete', r.id, 'حذف الحكم من الطاقم')}</div></td></tr>; })}</tbody></table></div></div>}
    {tab === 'news' && <div className="panel"><div className="panel-head"><h2 className="panel-title">{teamMode ? 'أخبار فريقك' : 'غرفة الأخبار'}</h2><button className="btn btn-primary btn-sm" onClick={() => openForm('news', { teamId: teamMode ? me.teamId : undefined })}><Plus size={14} />خبر جديد</button></div>{ownNews.map(n => <div className="flex gap-4 items-center p-4 border-t border-slate-600/30" key={n.id}><img src={n.image} alt="" className="w-20 h-14 rounded object-cover" /><div className="flex-1"><Link href={`/news/${n.id}`} className="text-xs font-bold hover:text-mint">{n.title}</Link><p className="text-[10px] muted mt-2">{n.category} · {arabicDate(n.createdAt.toISOString())}</p></div>{editButton('news', n)}{deleteButton('news.delete', n.id, 'حذف الخبر')}</div>)}{!ownNews.length && <EmptyState title="اكتب أول خبر لفريقك" />}</div>}
    {tab === 'gallery' && teamMode && <div><div className="flex justify-end mb-5"><button className="btn btn-primary" onClick={() => openForm('gallery', { teamId: me.teamId })}><Plus size={15} />إضافة صورة أو فيديو</button></div><div className="gallery-grid">{data.gallery.filter(g => g.teamId === me.teamId).map(item => <div className="gallery-item" key={item.id}>{item.type === 'video' ? <video src={item.url} controls preload="metadata" /> : <img src={item.url} alt={item.caption} />}<p>{item.caption}</p><button className="icon-btn absolute top-2 left-2" aria-label="حذف اللقطة" onClick={() => remove('gallery.delete', item.id, 'حذف هذه اللقطة؟')}><Trash2 size={14} /></button></div>)}</div></div>}
    {tab === 'info' && teamMode && ownTeam && <div className="panel p-7"><div className="flex gap-6 items-center mb-6"><TeamCrest team={ownTeam} size={90} /><div><h2 className="text-2xl">{ownTeam.name}</h2><p className="muted text-xs mt-2">{ownTeam.neighborhood} · {ownTeam.stadium}</p></div></div><p className="body-copy">{ownTeam.bio}</p><button className="btn btn-primary mt-6" onClick={() => openForm('team', { ...ownTeam, achievements: ownTeam.achievements.join('\n') })}><Pencil size={16} />تعديل هوية الفريق</button></div>}
    {tab === 'lineup' && teamMode && <div className="panel p-5"><div className="flex flex-wrap items-center justify-between gap-3 mb-6"><h2 className="panel-title"><Palette size={18} className="mint" />اختياراتك ليوم المباراة</h2><select className="input !w-auto" value={selectedMatch || ownMatches[0]?.id || ''} onChange={e => setSelectedMatch(Number(e.target.value))} aria-label="مباراة التشكيلة">{ownMatches.map(m => <option key={m.id} value={m.id}>{data.teams.find(t => t.id === m.homeId)?.name} × {data.teams.find(t => t.id === m.awayId)?.name} · {arabicDate(m.date)}</option>)}</select></div>{ownMatches.length ? <LineupBuilder key={selectedMatch || ownMatches[0]?.id} matchId={selectedMatch || ownMatches[0].id} teamId={me.teamId!} /> : <EmptyState title="ستصل التشكيلة مع موعد المباراة القادمة" />}</div>}
    {tab === 'polls' && !teamMode && <div className="panel"><div className="panel-head"><h2 className="panel-title">استفتاءات المدرجات</h2><button className="btn btn-primary btn-sm" onClick={() => openForm('poll')}><Plus size={14} />استفتاء جديد</button></div><table className="admin-table"><thead><tr><th>السؤال</th><th>الأصوات</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{data.polls.map(p => <tr key={p.id}><td>{p.question}</td><td className="mint">{p.options.reduce((sum, o) => sum + o.votes, 0)}</td><td><button className={`badge ${p.active ? 'badge-green' : 'badge-muted'}`} onClick={() => act('poll.save', { id: p.id, active: !p.active })}>{p.active ? 'مفتوح · إغلاق' : 'مغلق · فتح'}</button></td><td><div className="actions">{editButton('poll', p)}{deleteButton('poll.delete', p.id, 'حذف الاستفتاء وأصواته')}</div></td></tr>)}</tbody></table></div>}
    {tab === 'comments' && !teamMode && <div className="panel p-5"><h2 className="panel-title mb-1">مراجعة صوت المدرجات</h2><p className="text-[11px] muted mb-4">التعليقات الجديدة تنتظر اعتمادك قبل ظهورها للجماهير. اعتمدها أو احذفها بلمسة واحدة.</p>{[...data.comments].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1)).map(c => <div className="comment" key={c.id}><div className="avatar">{c.name[0]}</div><div className="flex-1"><div className="flex items-center gap-2 flex-wrap"><strong className="text-xs">{c.name}</strong>{c.status === 'pending' ? <span className="badge badge-gold !text-[8px]">بانتظار المراجعة</span> : c.status === 'approved' ? <span className="badge badge-green !text-[8px]">معتمد</span> : <span className="badge badge-red !text-[8px]">مرفوض</span>}</div><p>{c.body}</p><Link className="text-link !text-[10px] mt-2" href={`/${c.targetType === 'match' ? 'matches' : 'news'}/${c.targetId}`}>عرض المحتوى<ArrowLeft size={11} /></Link></div><div className="flex gap-2">{c.status === 'pending' && <button className="icon-btn !w-7 !h-7 hover:!text-mint" title="اعتماد التعليق" aria-label="اعتماد التعليق" onClick={() => act('comment.moderate', { id: c.id, status: 'approved' })}><Check size={14} /></button>}{deleteButton('comment.delete', c.id, 'حذف التعليق')}</div></div>)}{!data.comments.length && <EmptyState title="المدرجات هادئة… لا تعليقات بانتظار المراجعة" />}</div>}
    {tab === 'summary' && !teamMode && <WeeklySummarySection />}
    {tab === 'control' && !teamMode && <DeveloperControl />}
    {tab === 'notifications' && !teamMode && (
      <div className="panel p-6 max-w-xl mx-auto space-y-5" dir="rtl">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-mint/15 text-mint">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="panel-title text-base">إرسال إشعار فوري لهواتف المشجعين</h2>
            <p className="text-xs muted">سيصل هذا الإشعار لجميع المشجعين المشتركين على شاشات هواتفهم مباشرة.</p>
          </div>
        </div>

        <form onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const formData = new FormData(form);
          const title = formData.get('title') as string;
          const body = formData.get('body') as string;
          const href = formData.get('href') as string;

          if (!window.confirm(`هل أنت متأكد من إرسال هذا الإشعار لكل المشتركين؟\nالعنوان: ${title}`)) return;

          const res = await act('push.broadcast', { title, body, href });
          if (res) {
            alert('تم إرسال الإشعار بنجاح إلى جميع الأجهزة!');
            form.reset();
          }
        }} className="space-y-4">
          <label className="field">
            <span>عنوان الإشعار</span>
            <input className="input" name="title" required maxLength={100} placeholder="مثال: تنويه هام بخصوص مباراة اليوم" />
          </label>

          <label className="field">
            <span>نص الإشعار</span>
            <textarea className="input min-h-[90px]" name="body" required maxLength={300} placeholder="اكتب التفاصيل هنا التي ستظهر على شاشة القفل..." />
          </label>

          <label className="field">
            <span>الرابط عند الضغط (اختياري)</span>
            <input className="input" name="href" placeholder="/matches أو /news" defaultValue="/" />
          </label>

          <button type="submit" className="btn btn-primary w-full flex items-center justify-center gap-2">
            <BellRing size={16} />
            <span>إرسال الإشعار لجميع الهواتف الآن</span>
          </button>
        </form>
      </div>
    )}
    {tab === 'seasons' && !teamMode && <div className="detail-grid"><div className="panel p-6"><h2 className="panel-title mb-2"><Clock3 size={18} className="gold" />انطلاقة موسم جديد</h2><p className="text-[11px] muted leading-7 mb-5">كل شيء محفوظ بأمان: تُؤرشف نتائج وترتيب وهدّافو الموسم الحالي تلقائياً، ثم تُستنسخ البطولات بحالة «قادمة» باسم الموسم الجديد — والأرشيف يبقى للذاكرة والفخر.</p><NewSeasonForm /></div><div className="panel p-6"><div className="flex items-center justify-between mb-4"><h2 className="panel-title"><Trophy size={18} className="mint" />غرفة الألقاب والذكريات</h2><Link href="/archive" className="text-link !text-[10px]">الأرشيف العام<ArrowLeft size={12} /></Link></div>{data.seasons.map(sn => <div key={sn.id} className="py-4 border-t border-slate-600/30"><div className="flex justify-between items-center"><strong className="text-sm">{sn.name}</strong><span className="badge badge-muted">{sn.summary.length} بطولات</span></div><p className="text-[10px] muted mt-2">{sn.summary.filter(x => x.champion).map(x => `${x.tournament}: بطله ${x.champion}`).join(' · ') || sn.description}</p><div className="flex justify-end mt-2"><button className="text-[9px] muted hover:text-red-300 flex items-center gap-1" onClick={() => remove('season.delete', sn.id, 'حذف سجل هذا الموسم من الأرشيف؟ لن يتأثر عمل الموسم الحالي.')}><Trash2 size={11} />حذف السجل</button></div></div>)}{!data.seasons.length && <EmptyState title="الأرشيف ينتظر أول موسم" description="عند بدء موسم جديد يُحفظ سجل الترتيب والأبطال والهدافين هنا تلقائياً — ويبقى متاحاً للجماهير." />}</div></div>}
    {tab === 'social' && !teamMode && <SocialLinksSection />}
    {tab === 'backups' && !teamMode && <BackupsSection />}
    {tab === 'invites' && !teamMode && <div className="detail-grid"><div className="panel p-6"><h2 className="panel-title mb-3"><Link2 size={19} className="mint" />دعوة إداري فريق</h2><p className="text-xs muted leading-7 mb-5">الرابط يمنح صلاحية إدارة الفريق المحدد فقط. صالح لمدة 7 أيام، ويُستخدم مرة واحدة.</p><label className="field"><span>اختر الفريق</span><select className="input" value={inviteTeam} onChange={e => setInviteTeam(Number(e.target.value))}>{teamOptions}</select></label><button className="btn btn-primary mt-4 w-full" onClick={generateInvite} disabled={busy}>{busy ? <Spinner /> : <Plus size={16} />}إنشاء رابط دعوة</button>{newInvite && <div className="invite-box"><p className="text-xs mint flex items-center gap-2"><Check size={14} />الدعوة جاهزة للنسخ</p><code className="invite-url">{origin}/invite/{newInvite}</code><button className="btn btn-secondary btn-sm w-full" onClick={() => copyInvite(newInvite)}><Copy size={14} />نسخ رابط الدعوة</button></div>}<h3 className="text-sm mt-7 mb-3">الدعوات السابقة</h3>{data.invites.map(invite => <div className="py-4 border-t border-slate-600/30" key={invite.id}><div className="flex justify-between items-center"><strong className="text-xs">{data.teams.find(t => t.id === invite.teamId)?.name}</strong><span className={`badge ${invite.used ? 'badge-muted' : 'badge-green'}`}>{invite.used ? 'مستخدمة' : new Date(invite.expiresAt) < new Date() ? 'منتهية' : 'متاحة'}</span></div>{!invite.used && <div className="flex gap-2 mt-3"><button className="btn btn-ghost btn-sm" onClick={() => copyInvite(invite.token)}><Copy size={12} />نسخ الرابط</button>{deleteButton('invite.delete', invite.id, 'إلغاء الدعوة')}</div>}</div>)}{!data.invites.length && <p className="text-xs muted">لم تُنشئ دعوات بعد.</p>}</div><div className="panel p-6"><h2 className="panel-title mb-5"><Users size={18} className="gold" />حسابات المنصة</h2>{data.users.map(u => <div className="flex gap-3 items-center py-4 border-b border-slate-600/30" key={u.id}><div className="avatar">{u.name[0]}</div><div><strong className="text-xs">{u.name}</strong><p className="text-[10px] muted mt-1">{u.role === 'super' ? 'مدير المنصة · جميع الصلاحيات' : u.role === 'team' ? `إداري ${data.teams.find(t => t.id === u.teamId)?.name || 'فريق'}` : 'مشجّع · تفاعل وتصويت'}</p></div><ShieldCheck size={16} className="mr-auto mint" /></div>)}<p className="text-[11px] muted leading-7 mt-5">المشجع العام يستطيع التصويت والتعليق والتصدير، لكن لا يستطيع تعديل بيانات الفرق أو المباريات.</p></div></div>}
  </>;
}

function HalfMinutes() { const { data, act } = useApp(); const [v, setV] = useState(String(data.moderation?.halfMinutes || 45)); return <span className="flex items-center gap-2 w-full"><input className="input !w-24" type="number" min={5} max={60} value={v} onChange={e => setV(e.target.value)} /><button className="btn btn-secondary btn-sm" onClick={() => act('settings.halfMinutes', { halfMinutes: Number(v) })}>حفظ مدة الشوط</button><span className="muted">بعد انتهاء المدة يُحسب الوقت كوقت إضافي (مثلاً 45+2)</span></span>; }
