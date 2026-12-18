'use client';
import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from 'react';
import { useRouter } from '@/lib/next-shims/navigation';
import { runAction } from '@/lib/app.functions';
import { runAuthAction, syncAccountChanges, signInWithGoogle } from '@/lib/auth-client';
import { CheckCircle2, CircleAlert, ShieldCheck, ArrowLeft, LockKeyhole } from 'lucide-react';
import type { Snapshot } from '@/lib/data';
import { Modal, Brand, Spinner, FormField } from './ui';
import { EntityForm, type FormState } from './forms';
import { ExportStudio, type ExportTarget } from './export-studio';

type Result = { ok?: boolean; error?: string; message?: string; id?: number; token?: string; count?: number; needsConfirm?: boolean; [key: string]: unknown };
type AppContextType = { data: Snapshot; act: (action: string, payload?: Record<string, unknown>, options?: { silent?: boolean; refresh?: boolean; throwErrors?: boolean }) => Promise<Result | null>; notify: (message: string, error?: boolean) => void; openExport: (target: ExportTarget) => void; openLogin: () => void; openForm: (type: string, initial?: Record<string, unknown>) => void; remove: (action: string, id: number, label?: string) => Promise<void> };
const contextStore = globalThis as unknown as { __manarAppContext?: ReturnType<typeof createContext<AppContextType | null>> };
const AppContext = contextStore.__manarAppContext ??= createContext<AppContextType | null>(null);
export function useApp() { const context = useContext(AppContext); if (!context) throw new Error('يجب استخدام المزود'); return context; }
export function AppProvider({ data, children }: { data: Snapshot; children: ReactNode }) {
  const router = useRouter(); const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null); const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exportTarget, setExportTarget] = useState<ExportTarget | null>(null); const [login, setLogin] = useState(false); const [form, setForm] = useState<FormState | null>(null); const [deleting, setDeleting] = useState<{ action: string; id: number; label: string } | null>(null); const [busy, setBusy] = useState(false);
  const notify = useCallback((message: string, error = false) => { if (timer.current) clearTimeout(timer.current); setToast({ message, error }); timer.current = setTimeout(() => setToast(null), 4500); }, []);
  const act = useCallback(async (action: string, payload: Record<string, unknown> = {}, options: { silent?: boolean; refresh?: boolean; throwErrors?: boolean } = {}): Promise<Result | null> => {
    try {
      const authResult = await runAuthAction(action, payload);
      if (authResult) { if (!options.silent || authResult.needsConfirm) notify(authResult.message || 'تم'); if (options.refresh !== false) router.refresh(); return authResult; }
      let extra = ''; let body = payload;
      if (action === 'user.update') { extra = await syncAccountChanges(payload, data.me?.email); const { password: _password, ...rest } = payload; body = rest; }
      const response = JSON.parse(await runAction({ data: { action, payload: body } })) as { body: Result; status: number }; const result = { ...response.body, message: response.body.message ? String(response.body.message) + extra : response.body.message } as Result; if (response.status >= 400) throw new Error(String(result.error || 'تعذّر تنفيذ العملية')); if (!options.silent) notify(result.message || 'تم الحفظ بنجاح'); if (options.refresh !== false) router.refresh(); return result; } catch (error) { if (options.throwErrors) throw error; if (!options.silent) notify(error instanceof Error ? error.message : 'تعذّر الاتصال بالخادم', true); return null; }
  }, [notify, router, data.me?.email]);
  const openForm = (type: string, initial: Record<string, unknown> = {}) => { if (!data.me) { setLogin(true); return; } setForm({ type, initial }); };
  const remove = async (action: string, id: number, label = 'هل تريد حذف هذا العنصر؟') => setDeleting({ action, id, label });
  return <AppContext.Provider value={{ data, act, notify, openExport: setExportTarget, openLogin: () => setLogin(true), openForm, remove }}>{children}
    {toast && <div className={`toast ${toast.error ? 'error' : ''}`} role="status">{toast.error ? <CircleAlert size={20} /> : <CheckCircle2 size={20} />}<span>{toast.message}</span></div>}
    {exportTarget && <ExportStudio target={exportTarget} onClose={() => setExportTarget(null)} />}
    {form && <EntityForm state={form} onClose={() => setForm(null)} />}
    {login && <LoginDialog onClose={() => setLogin(false)} />}
    {deleting && <Modal title="تأكيد الحذف" onClose={() => setDeleting(null)}><p className="text-sm leading-8 text-slate-300">{deleting.label}</p><p className="muted text-xs mt-2">لا يمكن التراجع عن هذه العملية. ستُحدّث البيانات المرتبطة تلقائياً.</p><div className="form-actions"><button className="btn btn-ghost" onClick={() => setDeleting(null)}>إلغاء</button><button className="btn btn-danger" disabled={busy} onClick={async () => { setBusy(true); const result = await act(deleting.action, { id: deleting.id }); setBusy(false); if (result) { setDeleting(null); notify('تم حذف العنصر بنجاح'); } }}>{busy ? <Spinner /> : 'تأكيد الحذف'}</button></div></Modal>}
  </AppContext.Provider>;
}
function LoginDialog({ onClose }: { onClose: () => void }) {
  const { act, data } = useApp(); const [mode, setMode] = useState('login'); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [sent, setSent] = useState('');
  async function submit(formData: FormData) {
    setBusy(true); setError('');
    try {
      const result = await act(mode, Object.fromEntries(formData), { silent: true, throwErrors: true });
      if (result?.needsConfirm) { setSent(String(result.message || '')); return; }
      if (result) onClose();
      else setError(mode === 'password.reset' ? 'تعذّر إرسال الرابط. تحقق من البريد.' : 'تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'تعذّر تسجيل الدخول. تحقق من الاتصال وحاول مجدداً.');
    } finally { setBusy(false); }
  }
  async function google() { setError(''); try { await signInWithGoogle(); } catch (e) { setError(e instanceof Error ? e.message : 'تعذّر الدخول عبر Google'); } }
  return <Modal title="أهلاً بك في عائلة المنار" onClose={onClose}><div className="flex justify-center mb-5"><Brand /></div><div className="tabs justify-center mb-6"><button className={`tab ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setError(''); }}>تسجيل الدخول</button>{data.moderation?.allowSignup !== false && <button className={`tab ${mode === 'register' ? 'active' : ''}`} onClick={() => { setMode('register'); setError(''); }}>حساب مشجّع جديد</button>}</div>{sent ? <div className="panel p-5 text-center"><CheckCircle2 size={28} className="mint mx-auto mb-3" /><p className="text-sm leading-8">{sent}</p><button className="btn btn-ghost w-full mt-4" onClick={() => { setSent(''); setMode('login'); }}>العودة لتسجيل الدخول</button></div> : <>{mode === 'password.reset' && <p className="text-xs muted leading-7 mb-4">انتقلت المنصة إلى نظام دخول جديد. إن كان لديك حساب سابق، أدخل بريدك وسنرسل لك رابطاً لاختيار كلمة مرور جديدة — يبقى ملفك وبياناتك كما هي.</p>}<form action={submit} className="flex flex-col gap-4">{mode === 'register' && <FormField label="الاسم الكامل"><input className="input" name="name" placeholder="اسمك بين الجماهير" required maxLength={70} /></FormField>}<FormField label="البريد الإلكتروني"><input className="input" name="email" type="email" dir="ltr" placeholder="you@example.com" required autoComplete="email" /></FormField>{mode !== 'password.reset' && <FormField label="كلمة المرور"><input className="input" name="password" type="password" dir="ltr" placeholder="••••••••" minLength={8} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></FormField>}{error && <div className="form-error" role="alert">{error}</div>}<button disabled={busy} className="btn btn-primary w-full">{busy ? <Spinner /> : <LockKeyhole size={16} />}{mode === 'login' ? 'تسجيل الدخول' : mode === 'password.reset' ? 'أرسل رابط كلمة المرور' : 'إنشاء حساب مشجّع'}</button></form><button type="button" className="btn btn-ghost w-full mt-3" onClick={google}>المتابعة بحساب Google</button><button type="button" className="text-link text-xs mt-3 block mx-auto" onClick={() => { setMode(mode === 'password.reset' ? 'login' : 'password.reset'); setError(''); }}>{mode === 'password.reset' ? 'العودة لتسجيل الدخول' : 'أول دخول بعد الانتقال / نسيت كلمة المرور'}</button></>}<div className="mt-6 pt-5 border-t border-slate-600/50 text-center"><p className="text-[10px] muted leading-6 flex items-center justify-center gap-2"><ShieldCheck size={13} className="mint" />أبواب الملاعب مفتوحة للجماهير، ولوحات الإدارة لأصحاب الصلاحية فقط.</p><p className="text-[10px] muted mt-1">بيانات دخول الإدارة تحصل عليها من مدير المنصة، وتستطيع تغييرها من ملفك الشخصي لاحقاً.</p></div>{data.me && <button className="btn btn-ghost w-full mt-4" onClick={onClose}>المتابعة بحسابي <ArrowLeft size={15} /></button>}</Modal>;
}
