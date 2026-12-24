'use client';
import { useState, useId, type ReactNode } from 'react';
import { Save, UploadCloud, Info, Sparkles, ImagePlus, Flag } from 'lucide-react';
import { useApp } from './context';
import { Modal, FormField, Spinner, TeamCrest } from './ui';
import { todayKey, compressImage, formatFileSize } from '@/lib/utils';
import { uploadPreparedImage } from '@/lib/media-upload';
import { positionLabels } from '@/lib/stats';
import { playersForSquad } from '@/lib/player-squads';
export type FormState = { type: string; initial: Record<string, unknown> };
const titles: Record<string, string> = {
  playersBulk: 'إضافة قائمة لاعبين (نص أو ملف)',
  team: 'بيانات الفريق',
  player: 'بطاقة اللاعب',
  match: 'إعداد المواجهة',
  score: 'تحديث نتيجة المباراة',
  event: 'تسجيل حدث في المباراة',
  tournament: 'إعداد البطولة',
  news: 'كتابة خبر جديد',
  referee: 'بيانات الحكم',
  poll: 'استفتاء الجماهير',
  gallery: 'إضافة إلى معرض الفريق',
  career: 'ضافة محطة في مسيرة اللاعب',
};
function ImageUpload({ value, onChange, name = 'photo' }: { value: string; onChange: (value: string) => void; name?: string }) {
  const id = useId();
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  const [compressionNote, setCompressionNote] = useState('');
  return <div className="flex flex-wrap items-center gap-3">
    <div className="player-avatar !w-14 !h-14">{value ? <img src={value} alt="معاينة الصورة" /> : <ImagePlus size={22} />}</div>
    <label htmlFor={id} className="btn btn-secondary btn-sm cursor-pointer">{busy ? <Spinner /> : <UploadCloud size={15} />}{busy ? 'جارٍ ضغط الصورة…' : 'رفع صورة'}
      <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={busy} onChange={async e => {
        const file = e.target.files?.[0]; e.currentTarget.value = ''; if (!file) return;
        setBusy(true); setCompressionNote('');
        try {
          const compressed = await compressImage(file);
          onChange(await uploadPreparedImage(compressed, file.name));
          const saved = Math.max(0, Math.round((1 - compressed.compressedBytes / compressed.originalBytes) * 100));
          setCompressionNote(`تم ضغط الصورة إلى ${formatFileSize(compressed.compressedBytes)}${saved > 0 ? ` (توفير ${saved}٪)` : ''}`);
        } catch (error) { notify((error as Error).message, true); }
        finally { setBusy(false); }
      }} />
    </label>
    <input type="hidden" name={name} value={value} />
    {value && <button type="button" className="text-xs muted" onClick={() => { onChange(''); setCompressionNote(''); }}>إزالة</button>}
    {compressionNote && <span className="w-full text-[10px] text-emerald-500" role="status">{compressionNote}</span>}
  </div>;
}
export function EntityForm({ state, onClose }: { state: FormState; onClose: () => void }) {
  const { data, act, notify } = useApp(); const { type, initial } = state; const me = data.me; const isSuper = me?.role === 'super';
  const defaults: Record<string, unknown> = { founded: 2020, color: '#78dfab', awayColor: '#ffffff', emblem: 'shield', approved: true, age: 22, number: 10, position: 'MID', officialStatus: 'official', leagueName: 'دوري كرة المنار', teamId: me?.teamId || data.teams[0]?.id, homeId: data.teams[0]?.id, awayId: data.teams[1]?.id, date: todayKey(), time: '19:30', stadium: data.teams.find(t => t.id === me?.teamId)?.stadium || 'ملعب المنار الشعبي', status: 'scheduled', homeScore: 0, awayScore: 0, minute: 0, format: 'league', season: '2026', startDate: todayKey(), category: 'أخبار الفرق', image: '/images/stadium.jpg', type: 'image', active: true, fromYear: 2023, ...initial };
  for (const key of ['achievements', 'administrators', 'assistantCoaches']) if (Array.isArray(defaults[key])) defaults[key] = (defaults[key] as string[]).join('\n');
  if (type === 'event') { const em = data.matches.find(m => m.id === Number(initial.matchId)); const tId = Number(initial.teamId || em?.homeId); Object.assign(defaults, { type: ['goal', 'yellow', 'red', 'own-goal', 'sub'].includes(String(initial.type)) ? initial.type : 'goal', teamId: tId, playerId: initial.playerId ?? playersForSquad(data, tId)[0]?.id, minute: initial.minute || 1, assistId: '' }); }
  const [values, setValues] = useState(defaults); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const v = (key: string) => values[key] === undefined || values[key] === null ? '' : String(values[key]);
  const set = (key: string, value: unknown) => setValues(old => ({ ...old, [key]: value }));
  const field = (key: string, label: string, kind = 'text', extra: Record<string, unknown> = {}) => <FormField label={label}><input className="input" name={key} type={kind} value={v(key)} onChange={e => set(key, e.target.value)} dir={['text', 'textarea'].includes(kind) ? 'rtl' : 'ltr'} {...extra} /></FormField>;
  const area = (key: string, label: string, rows = 3) => <FormField label={label} full><textarea className="input resize-y" name={key} rows={rows} value={v(key)} onChange={e => set(key, e.target.value)} {...(type === 'news' && key === 'title' ? { required: true } : {})} /></FormField>;
  const select = (key: string, label: string, options: { value: string | number; label: string }[], change?: (value: string) => void) => <FormField label={label}><select className="input" name={key} value={v(key)} onChange={e => { set(key, e.target.value); change?.(e.target.value); }}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></FormField>;
  const teamOptions = data.teams.filter(t => t.approved || isSuper).map(t => ({ value: t.id, label: t.name }));
  const editableTeams = isSuper ? teamOptions : teamOptions.filter(t => Number(t.value) === me?.teamId);
  let content: ReactNode = null;
  if (type === 'team') content = <>{field('name', 'اسم الفريق', 'text', { required: true, maxLength: 70 })}{field('shortName', 'الاسم المختصر', 'text', { required: true, maxLength: 20 })}{field('neighborhood', 'الحي / المنطقة', 'text', { required: true })}{field('founded', 'سنة التأسيس', 'number', { min: 1900, max: 2026, required: true })}{field('stadium', 'الملعب', 'text', { required: true })}{field('manager', 'المدرب الرئيسي', 'text', { required: true })}{field('color', 'لون القميص الأساسي', 'color')}{field('awayColor', 'لون القميص الاحتياطي', 'color')}{select('emblem', 'رمز الشعار', [{ value: 'shield', label: 'درع الفريق' }, { value: 'sun', label: 'المنار' }, { value: 'star', label: 'النجم' }, { value: 'stars', label: 'النجوم' }, { value: 'flame', label: 'الشعلة' }, { value: 'crown', label: 'التاج' }, { value: 'zap', label: 'الطاقة' }, { value: 'trophy', label: 'الكأس' }])}<div className="flex items-end pb-2 gap-3"><TeamCrest team={{ name: v('shortName') || 'فريقك', color: v('color'), emblem: v('emblem') }} size={42} />{isSuper && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="approved" defaultChecked={values.approved === true} />فريق معتمد</label>}</div><div className="full"><p className="text-xs mb-2">شعار الفريق المخصص · اختياري</p><ImageUpload name="logo" value={v('logo')} onChange={value => set('logo', value)} /></div>{area('bio', 'نبذة عن الفريق', 3)}{area('achievements', 'إنجازات الفريق · كل إنجاز في سطر', 3)}{area('administrators', 'أسماء إداريي الفريق · الاسم والصفة بكل سطر', 3)}{area('assistantCoaches', 'الكادر التدريبي المساعد · الاسم والصفة بكل سطر (مثال: علي حسن — مساعد مدرب)', 3)}</>;
  if (type === 'player') {
    const positionOptions = Object.entries(positionLabels).map(([value, label]) => ({ value, label }));
    content = <>{select('teamId', 'الفريق', editableTeams)}{field('name', 'الاسم الكامل', 'text', { required: true, maxLength: 100 })}{field('age', 'العمر · اختياري', 'number', { min: 10, max: 65, placeholder: '— اختياري —' })}{select('position', 'المركز', positionOptions)}{field('number', 'رقم القميص · اختياري', 'text', { inputMode: 'numeric', placeholder: '—' })}<div className="flex flex-col justify-end"><ImageUpload value={v('photo')} onChange={value => set('photo', value)} /></div>{area('bio', 'نبذة عن اللاعب', 3)}{area('achievements', 'إنجازات اللاعب · كل إنجاز في سطر', 3)}</>;
  }
  if (type === 'playersBulk') {
    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.currentTarget.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const textContent = String(event.target?.result || '');
        set('rawText', textContent);
      };
      reader.readAsText(file, 'utf-8');
    };

    const linesCount = v('rawText').split(/\r?\n/).filter(l => l.trim().length > 1).length;

    content = (
      <>
        {select('teamId', 'الفريق المستهدف', editableTeams)}
        <div className="full flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-200">ألصق القائمة هنا (كل لاعب في سطر):</span>
            <label className="btn btn-secondary btn-sm cursor-pointer">
              <UploadCloud size={14} /> رفع ملف (.txt / .csv)
              <input type="file" accept=".txt,.csv" className="sr-only" onChange={handleFileUpload} />
            </label>
          </div>
          <textarea
            className="input resize-y font-mono text-sm leading-relaxed"
            rows={8}
            placeholder={'مثال بسيط:\n10 - أحمد علي (مهاجم)\n1 - كرار جاسم (حارس)\nأو بالتفاصيل: أحمد علي | 10 | مهاجم | هداف الدوري؛ أفضل لاعب 2025'}
            value={v('rawText')}
            onChange={e => set('rawText', e.target.value)}
            dir="rtl"
            required
          />
          <div className="flex items-center justify-between text-xs muted px-1">
            <span>اللاعبين المكتشفين: <strong className="mint">{linesCount}</strong> لاعب</span>
            <span>يكتشف النظام الرقم والمركز تلقائياً إن وُجد، ويضع قيماً افتراضية إن لم تذكر.</span>
          </div>
        </div>
      </>
    );
  }
  const appointment = (key: string, label: string, kind: string) => <><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!v(key)} onChange={e => set(key, e.target.checked ? '' : key === 'time' ? '14:00' : todayKey())} />{key === 'time' ? 'وقت غير محدد' : 'تاريخ غير محدد'}</label>{field(key, label, kind, { disabled: !v(key), required: !!v(key) })}</>;
  if (type === 'match') content = <>{select('homeId', 'الفريق الأول', teamOptions)}{select('awayId', 'الفريق الثاني', teamOptions)}{appointment('date', 'تاريخ المباراة', 'date')}{appointment('time', 'وقت البداية', 'time')}{field('stadium', 'الملعب', 'text', { required: true })}{select('tournamentId', 'البطولة', [{ value: '', label: 'مباراة ودية' }, ...data.tournaments.map(t => ({ value: t.id, label: t.name }))])}{select('refereeId', 'حكم المباراة', [{ value: '', label: 'يُحدد لاحقاً' }, ...data.referees.map(r => ({ value: r.id, label: `${r.name}${r.userId ? ' · رسمي معتمد' : ''}` }))])}{field('round', 'الجولة / الدور', 'text', { placeholder: 'الجولة الأولى' })}{area('report', 'تقرير المباراة', 3)}</>;
  if (type === 'score') {
    const match = data.matches.find(m => m.id === Number(initial.id)); const tournament = data.tournaments.find(t => t.id === match?.tournamentId); const knockout = tournament && tournament.format !== 'league' && match?.stage !== 'group'; const matchPlayers = [...new Map([...(match ? playersForSquad(data, match.homeId) : []), ...(match ? playersForSquad(data, match.awayId) : [])].map(player => [player.id, player])).values()];
    content = <><div className="full flex items-center justify-center gap-5 mb-2"><TeamCrest team={data.teams.find(t => t.id === match?.homeId)} size={48} /><strong>{match?.homeScore} - {match?.awayScore}</strong><TeamCrest team={data.teams.find(t => t.id === match?.awayId)} size={48} /></div>{field('homeScore', 'أهداف الفريق الأول', 'number', { min: 0, max: 99, required: true })}{field('awayScore', 'أهداف الفريق الثاني', 'number', { min: 0, max: 99, required: true })}{select('status', 'حالة المباراة', [{ value: 'scheduled', label: 'لم تبدأ' }, { value: 'live', label: 'مباشر الآن' }, { value: 'finished', label: 'انتهت المباراة' }], value => set('status', value))}{field('minute', 'دقيقة المباراة', 'number', { min: 0, max: 120, required: true })}{select('motmPlayerId', 'نجم المباراة (اختيار الرابطة)', [{ value: '', label: 'لم يُحدد بعد' }, ...matchPlayers.map(p => ({ value: p.id, label: `${p.name} (${data.teams.find(t => t.id === p.teamId)?.name || ''})` }))])}{knockout && v('status') === 'finished' && <><div className="full flex items-center gap-2 text-xs gold"><Info size={16} />في أدوار خروج المغلوب، تُحسم نتيجة التعادل بركلات الترجيح.</div>{field('penaltyHome', 'ترجيح الفريق الأول', 'number', { min: 0, max: 30 })}{field('penaltyAway', 'ترجيح الفريق الثاني', 'number', { min: 0, max: 30 })}</>}{area('report', 'تقرير المباراة النهائي', 4)}<p className="full text-xs muted">تأكيد النتيجة ينهي المباراة ويحدّث الترتيب ومسيرة الفائز في الكأس تلقائياً.</p></>;
  }
  if (type === 'event') {
    const match = data.matches.find(m => m.id === Number(initial.matchId));
    const teams = data.teams.filter(t => [match?.homeId, match?.awayId].includes(t.id));
    const teamId = Number(values.teamId || match?.homeId);
    const players = playersForSquad(data, teamId);
    const isSub = v('type') === 'sub';
    const isGoal = v('type') === 'goal';

    content = (
      <>
        {select('teamId', 'الفريق', teams.map(t => ({ value: t.id, label: t.name })), value => {
          const p = playersForSquad(data, Number(value))[0];
          set('playerId', p?.id);
          set('assistId', '');
        })}
        {select('type', 'نوع الحدث', [
          { value: 'goal', label: 'هدف' },
          { value: 'yellow', label: 'بطاقة صفراء' },
          { value: 'red', label: 'بطاقة حمراء' },
          { value: 'sub', label: 'تبديل (دخول وخروج)' },
          { value: 'own-goal', label: 'هدف في المرمى الذاتي' }
        ])}
        {isSub ? (
          <>
            {select('playerId', 'اللاعب البديل (الداخل للملعب 🔺)', players.map(p => ({ value: p.id, label: `${p.number || '—'} · ${p.name}` })))}
            {select('assistId', 'اللاعب المستبدل (الخارج من الملعب 🔻)', [
              { value: '', label: 'غير محدد' },
              ...players.filter(p => p.id !== Number(values.playerId)).map(p => ({ value: p.id, label: `${p.number || '—'} · ${p.name}` }))
            ])}
          </>
        ) : (
          select('playerId', 'اللاعب', players.map(p => ({ value: p.id, label: `${p.number || '—'} · ${p.name}` })))
        )}
        {field('minute', 'الدقيقة', 'number', { min: 1, max: 120, required: true })}
        {isGoal && select('assistId', 'صانع الهدف · اختياري', [
          { value: '', label: 'دون صناعة' },
          ...players.filter(p => p.id !== Number(values.playerId)).map(p => ({ value: p.id, label: p.name }))
        ])}
        <p className="full text-xs muted">
          {isSub ? 'تسجيل التبديل يوثق اللاعب الداخل والخارج في شريط أحداث المباراة.' : 'تُضاف الأهداف والبطاقات إلى سجل المباراة وإحصاءات اللاعبين فوراً.'}
        </p>
      </>
    );
  }
  if (type === 'tournament') content = <>{field('name', 'اسم البطولة', 'text', { required: true })}{select('format', 'نظام البطولة', [{ value: 'league', label: 'دوري · الجميع ضد الجميع' }, { value: 'cup', label: 'كأس · خروج المغلوب' }, { value: 'groups', label: 'مجموعتان ثم نصف النهائي' }])}{field('season', 'الموسم', 'text', { required: true })}{appointment('startDate', 'تاريخ الانطلاق', 'date')}{area('description', 'وصف البطولة', 2)}{select('sourceTournamentId', 'التأهل من بطولة أخرى · اختياري', [{ value: '', label: 'بدون ربط — المشاركة مباشرة' }, ...data.tournaments.filter(t => t.format !== 'cup' && t.status !== 'archived' && t.id !== Number(initial.id)).map(t => ({ value: t.id, label: `${t.name} · ${t.format === 'league' ? 'دوري' : 'مجموعات'}` }))])}{Number(values.sourceTournamentId || 0) > 0 && select('qualifiers', 'عدد المراكز المتأهلة', [{ value: '', label: 'اختر العدد' }, ...[1, 2, 3, 4, 5, 6, 8].map(n => ({ value: n, label: `أول ${n} مراكز في الترتيب` }))])}{Number(values.sourceTournamentId || 0) > 0 && select('qualificationRule', 'قاعدة التأهل', [{ value: 'top', label: 'أفضل N مراكز (الصدارة)' }, { value: 'groupWinners', label: 'أوائل المجموعات فقط' }, { value: 'topAndBottom', label: 'أفضل N مع الحفاظ على الفرق المحلية' }])}{Number(values.sourceTournamentId || 0) > 0 && <p className="full text-[10px] mint flex items-center gap-2"><Info size={13} />عند توليد الجدول، تُسحب أسماء المتأهلين تلقائياً من ترتيب البطولة المصدر.</p>}<div className="full"><p className="text-xs mb-3">الفرق المشاركة <span className="muted">· حدّد فريقين على الأقل</span></p><div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{data.teams.filter(t => t.approved).map(t => <label key={t.id} className="flex items-center gap-2 p-2 border border-slate-600/50 rounded-md text-xs cursor-pointer"><input type="checkbox" name="teamIds" value={t.id} defaultChecked={Array.isArray(initial.teamIds) ? (initial.teamIds as number[]).includes(t.id) : true} /><TeamCrest team={t} size={22} />{t.name}</label>)}</div></div>{!initial.id && <label className="full flex gap-2 items-center text-xs mint"><input type="checkbox" name="generate" defaultChecked /><Sparkles size={15} />توليد جدول المواجهات تلقائياً بعد الحفظ</label>}<p className="full text-xs muted">الدوري يولّد جميع الجولات. الكأس ينشئ شجرة الأدوار ويتكفّل بالتأهل التلقائي عند اعتماد النتائج.</p></>;
  if (type === 'news') content = <>{select('teamId', 'الفريق المرتبط بالخبر', [{ value: '', label: 'خبر عام' }, ...editableTeams])}{select('category', 'تصنيف الخبر', ['أخبار الفرق', 'تغطية المباريات', 'أخبار البطولات', 'قصص من ملاعبنا'].map(x => ({ value: x, label: x })))}<div className="full">{field('title', 'عنوان الخبر', 'text', { required: true, maxLength: 180 })}</div>{area('excerpt', 'المقدمة المختصرة · اختياري', 2)}{area('body', 'نص الخبر · اختياري', 7)}<FormField label="صورة الخبر" full><ImageUpload name="image" value={v('image')} onChange={value => set('image', value)} /></FormField></>;
  if (type === 'referee') content = (
    <>
      <div className="full">
        <p className="text-xs mb-2">صورة الحكم الرسمية · تظهر في صفحة المباراة والملصقات</p>
        <ImageUpload name="photo" value={v('photo')} onChange={value => set('photo', value)} />
      </div>
      {field('name', 'اسم الحكم الكامل', 'text', { required: true, maxLength: 80 })}
      {field('phone', 'رقم الهاتف والتواصل · اختياري', 'tel')}
      {field('badgeNumber', 'رقم الشارة الرسمية', 'text', { placeholder: 'REF-001' })}
      {field('age', 'العمر · اختياري', 'number', { min: 15, max: 75 })}
      {select('officialStatus', 'الصفة التحكيمية', [
        { value: 'official', label: 'حكم ساحة معتمد' },
        { value: 'assistant', label: 'حكم مساعد (راية)' },
        { value: 'var', label: 'حكم تقنية الفيديو (VAR)' },
        { value: 'fourth', label: 'حكم رابع' },
        { value: 'trainee', label: 'حكم متدرّب' },
      ])}
      {field('leagueName', 'الهيئة / البطولة المقيّد بها', 'text', { placeholder: 'دوري كرة المنار' })}
      {!initial.userId ? (
        <>
          <div className="full flex items-center gap-2 text-xs gold mt-2">
            <Flag size={15} />
            إنشاء حساب دخول رسمي للحكم (لتمكينه من بدء المباريات وتسجيل الأهداف والبطاقات)
          </div>
          {field('email', 'بريد الحكم لتسجيل الدخول', 'email')}
          {field('password', 'كلمة مرور حساب الحكم', 'password', { minLength: 6, autoComplete: 'new-password' })}
          <p className="full text-[10px] muted">إذا تركت البريد وكلمة المرور فارغين يبقى الحكم للعرض فقط دون حساب دخول.</p>
        </>
      ) : (
        <div className="full bg-emerald-950/40 border border-emerald-500/30 p-2.5 rounded-lg text-xs text-emerald-400">
          ✓ هذا الحكم يملك حساب دخول رسمي مفعّل على المنصة.
        </div>
      )}
    </>
  );
  if (type === 'poll') content = <>{field('question', 'سؤال الاستفتاء', 'text', { required: true })}{field('description', 'وصف قصير')}<FormField label="الخيارات · خياران على الأقل، كل خيار في سطر" full><textarea className="input" name="options" rows={5} defaultValue={Array.isArray(initial.options) ? (initial.options as { label: string }[]).map(o => o.label).join('\n') : ''} required disabled={!!initial.id} /></FormField>{initial.id && <p className="full text-xs muted">لا تتغير خيارات الاستفتاء بعد إنشائه حفاظاً على الأصوات السابقة.</p>}<label className="full flex gap-2 items-center text-xs"><input type="checkbox" name="active" defaultChecked={values.active !== false} />فتح باب التصويت للجماهير</label></>;
  if (type === 'gallery') content = <>{select('teamId', 'الفريق', editableTeams)}{select('type', 'نوع المحتوى', [{ value: 'image', label: 'صورة' }, { value: 'video', label: 'فيديو' }])}<div className="full">{field('caption', 'وصف اللقطة', 'text', { required: true })}</div>{v('type') === 'image' ? <div className="full"><ImageUpload value={v('url')} onChange={value => set('url', value)} /><input type="hidden" name="url" value={v('url')} /></div> : field('url', 'رابط الفيديو المباشر', 'url', { required: true, placeholder: 'https://example.com/video.mp4' })}<p className="full text-xs muted">استخدم رابط فيديو مباشر بصيغة MP4. يمكن تشغيله داخل معرض الفريق.</p></>;
  if (type === 'career') content = <>{field('teamName', 'اسم الفريق السابق', 'text', { required: true })}{field('fromYear', 'من سنة', 'number', { min: 1980, max: 2026, required: true })}{field('toYear', 'إلى سنة', 'number', { min: 1980, max: 2026 })}</>;
  async function submit() {
    setBusy(true); setError(''); let action = `${type}.save`; if (type === 'score') action = 'match.score'; if (type === 'event') action = 'event.add'; if (type === 'playersBulk') action = 'players.bulk';
    const payload = { ...values }; if (type === 'team') { payload.approved = document.querySelector<HTMLInputElement>('[name="approved"]')?.checked ?? true; }
    if (type === 'poll' && initial.id) delete payload.active;
    if (type === 'poll') payload.active = document.querySelector<HTMLInputElement>('[name="active"]')?.checked ?? true;
    if (type === 'tournament') payload.teamIds = Array.from(document.querySelectorAll<HTMLInputElement>('[name="teamIds"]:checked')).map(el => Number(el.value));
    if (type === 'gallery' && values.type === 'image') payload.url = values.url;
    let result: Awaited<ReturnType<typeof act>>;
    try {
      result = await act(action, payload, { silent: true, throwErrors: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      const databaseFailure = /failed query|sqlstate|database|relation .* does not exist|column .* does not exist|duplicate key|violates .* constraint/i.test(message);
      const databaseCode = message.match(/^DATABASE_ERROR:([A-Z0-9]+)(?::([A-Za-z0-9_]+))?$/);
      const databaseReasons: Record<string, string> = {
        '23503': 'مرجع الفريق أو اللاعب غير موجود في قاعدة البيانات',
        '23505': 'رقم الحدث مكرر في قاعدة البيانات',
        '23502': 'هناك قيمة إلزامية ناقصة',
        '42703': 'عمود مطلوب غير موجود؛ يلزم تطبيق ترحيل قاعدة البيانات',
        '42P01': 'جدول مطلوب غير موجود؛ يلزم تطبيق ترحيل قاعدة البيانات',
      };
      const msg = databaseFailure
        ? type === 'event'
          ? databaseCode
            ? `تعذّر تسجيل الحدث (${databaseCode[1]}${databaseCode[2] ? `، ${databaseCode[2]}` : ''}): ${databaseReasons[databaseCode[1]] || 'أرسل رمز الخطأ لمدير المنصة حتى يحدد سبب قاعدة البيانات'}.`
            : 'تعذّر تسجيل الحدث بسبب قاعدة البيانات. أبلغ مدير المنصة مع ذكر المباراة ونوع الحدث.'
          : 'تعذّر الحفظ بسبب مشكلة في قاعدة البيانات. أبلغ مدير المنصة.'
        : message || (type === 'event'
          ? 'تعذّر تسجيل الحدث. تحقق من صلاحية الحساب ومن ارتباط اللاعب بالفريق.'
          : type === 'news'
            ? 'تعذّر نشر الخبر. تأكد من إدخال عنوان الخبر ومن صلاحية حسابك.'
            : 'تعذّر الحفظ. يرجى مراجعة الحقول المطلوبة والتأكد من عدم تكرار البيانات.');
      setError(msg);
      setBusy(false);
      return;
    }
    if (!result) {
      setError(type === 'event'
        ? 'تعذّر تسجيل الحدث. تحقق من صلاحية الحساب ومن ارتباط اللاعب بالفريق.'
        : type === 'news'
          ? 'تعذّر نشر الخبر. تأكد من إدخال عنوان الخبر ومن صلاحية حسابك.'
          : 'تعذّر الحفظ. يرجى مراجعة الحقول المطلوبة والتأكد من عدم تكرار البيانات.');
      setBusy(false);
      return;
    }
    if (type === 'tournament' && !initial.id && document.querySelector<HTMLInputElement>('[name="generate"]')?.checked) { const generated = await act('tournament.generate', { id: result.id }, { silent: true }); if (!generated) { setError('حُفظت البطولة، لكن تعذّر توليد الجدول. حاول من صفحة البطولة.'); setBusy(false); return; } notify(`تم إنشاء البطولة وجدولة ${generated.count} مباراة`); } else if (type === 'playersBulk') { const skipped = Array.isArray(result.skippedNames) && result.skippedNames.length > 0 ? ` (تم استبعاد المكررين: ${result.skippedNames.slice(0, 3).join('، ')}${result.skippedNames.length > 3 ? '...' : ''})` : ''; notify(`تمت إضافة ${result.count || ''} لاعب بنجاح${Number(result.updatedAchievements) > 0 ? `، وتحديث إنجازات ${result.updatedAchievements} لاعب` : ''}${skipped}`); } else notify(type === 'event' ? 'تم تسجيل الحدث وتحديث المباراة' : 'تم حفظ التغييرات بنجاح');
    setBusy(false); onClose();
  }
  return <Modal title={`${initial.id && type !== 'event' && type !== 'playersBulk' ? 'تعديل ' : ''}${titles[type] || 'إدارة البيانات'}`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); void submit(); }}><div className="form-grid">{content}</div>{error && <div className="form-error mt-4" role="alert">{error}</div>}<div className="form-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <Spinner /> : <Save size={16} />}حفظ التغييرات</button></div></form></Modal>;
}
