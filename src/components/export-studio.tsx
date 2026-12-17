'use client';
import { useEffect, useRef, useState } from 'react';
import { Download, Palette, ShieldCheck, LockKeyhole, Image, Smartphone, FileText, Check, Share2, SlidersHorizontal, Sparkles, CircleAlert, Layers } from 'lucide-react';
import { useApp } from './context';
import { resolveBranding } from '@/lib/brand';
import { Modal, Spinner, FormField } from './ui';
import { Poster, drawCanvasBranding, posterHeight, type PosterSettings } from './poster';
export type ExportTarget = { kind: 'table' | 'match' | 'lineup' | 'player' | 'team' | 'report' | 'news' | 'fixtures' | 'results' | 'cards'; id?: number; teamId?: number; group?: string; round?: string };
export const kindLabels = {
  table: 'جدول الترتيب',
  fixtures: 'جدول المواجهات القادمة',
  results: 'نتائج الجولة والمباريات',
  cards: 'ترتيب الإنذارات والبطاقات',
  match: 'بوستر المواجهة الفردية',
  lineup: 'تشكيلة الفريق',
  player: 'بطاقة اللاعب',
  team: 'بطاقة الفريق',
  report: 'تقرير المباراة',
  news: 'بطاقة خبر'
} as const;
const themes: Record<string, PosterSettings> = {
  modern: { background: '#173b30', primary: '#78dfab', secondary: '#e9ce83', template: 'modern', details: true },
  classic: { background: '#f0f2e9', primary: '#285c43', secondary: '#a18040', template: 'classic', details: true },
  dark: { background: '#15232e', primary: '#78dfab', secondary: '#e9ce83', template: 'dark', details: true },
};
function resolveTarget(target: ExportTarget, data: ReturnType<typeof useApp>['data']): ExportTarget {
  const isTournamentType = ['table', 'fixtures', 'results', 'cards'].includes(target.kind);
  const defaultTourney = data.tournaments.find(t => t.format !== 'cup' && t.status !== 'archived')?.id || data.tournaments[0]?.id;
  const id = target.id ?? (isTournamentType ? defaultTourney : target.kind === 'player' ? data.players[0]?.id : target.kind === 'team' ? (target.teamId ?? data.teams[0]?.id) : target.kind === 'news' ? data.news[0]?.id : target.kind === 'lineup' ? data.matches.find(m => data.lineups.some(l => l.matchId === m.id && l.positions.length === 11))?.id : data.matches.find(m => m.status === 'live')?.id || data.matches[0]?.id);
  const match = data.matches.find(m => m.id === id);
  const teamId = target.kind === 'lineup' ? (target.teamId && [match?.homeId, match?.awayId].includes(target.teamId) ? target.teamId : data.lineups.find(l => l.matchId === id && l.positions.length === 11)?.teamId || match?.homeId) : undefined;
  return { ...target, id, teamId };
}
export function ExportStudio({ target, onClose }: { target: ExportTarget; onClose: () => void }) {
  const { data, notify } = useApp(); const [current, setCurrent] = useState<ExportTarget>(() => resolveTarget(target, data));
  const brand = resolveBranding(data.branding);
  const [settings, setSettings] = useState<PosterSettings>({ ...themes.modern, ...(brand.primary ? { primary: brand.primary } : {}), ...(brand.secondary ? { secondary: brand.secondary } : {}), ...(brand.background ? { background: brand.background } : {}) }); const [size, setSize] = useState('post'); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [done, setDone] = useState(false); const [lastBlob, setLastBlob] = useState<Blob | null>(null); const [previewWidth, setPreviewWidth] = useState(550);
  const captureRef = useRef<HTMLDivElement>(null), hiddenRef = useRef<HTMLDivElement>(null), previewRef = useRef<HTMLDivElement>(null); const height = posterHeight(size); const scale = Math.max(.1, Math.min((previewWidth - 40) / 1080, 510 / height));
  useEffect(() => { const node = previewRef.current; if (!node) return; const observer = new ResizeObserver(entries => setPreviewWidth(entries[0].contentRect.width)); observer.observe(node); return () => observer.disconnect(); }, []);
  const update = (key: keyof PosterSettings, value: string | boolean) => { setSettings(old => ({ ...old, [key]: value })); setDone(false); };
  const selectedMatch = data.matches.find(m => m.id === current.id);
  function changeKind(kind: ExportTarget['kind']) { if (kind === current.kind) return; setCurrent(resolveTarget({ kind }, data)); setDone(false); }
  async function renderCanvas() {
    if (!captureRef.current) throw new Error('لم يكتمل تجهيز التصميم بعد');
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 6000))]);
    await Promise.all(Array.from(captureRef.current.querySelectorAll('img')).map(img => img.complete ? Promise.resolve() : new Promise(resolve => { img.onload = resolve; img.onerror = resolve; })));
    const { default: html2canvas } = await import('html2canvas-pro');
    const canvas = await html2canvas(captureRef.current, { scale: size === 'pdf' ? 2 : 1, width: 1080, height, windowWidth: 1440, windowHeight: height + 40, backgroundColor: settings.background, useCORS: true, logging: false, imageTimeout: 15000, scrollX: 0, scrollY: 0, onclone: doc => { const hidden = doc.getElementById('manar-capture'); if (hidden) { doc.body.appendChild(hidden); hidden.style.position = 'absolute'; hidden.style.left = '0'; hidden.style.top = '0'; hidden.style.opacity = '1'; hidden.style.zIndex = '99999'; hidden.style.pointerEvents = 'none'; } doc.querySelectorAll('.modal-backdrop').forEach(element => element.remove()); Array.from(doc.body.children).forEach(element => { if (element !== hidden && element.tagName !== 'SCRIPT') (element as HTMLElement).style.display = 'none'; }); doc.body.style.overflow = 'visible'; const poster = hidden?.querySelector<HTMLElement>('[data-export-poster]'); if (poster) { poster.style.visibility = 'visible'; poster.style.transform = 'none'; } } });
    // Branding is rasterized into the final canvas, independently of editable poster content.
    drawCanvasBranding(canvas, settings, size, brand.siteName, brand.siteNameEn, brand.studioName);
    if (canvas.width < 1080 || canvas.height < height) throw new Error('تعذّر إنشاء التصميم بالدقة المطلوبة');
    return canvas;
  }
  async function download() {
    setBusy(true); setError(''); setDone(false);
    try { const canvas = await renderCanvas(); let blob: Blob;
      if (size === 'pdf') { const { jsPDF } = await import('jspdf'); const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true }); pdf.addImage(canvas, 'PNG', 0, 0, 210, 297, undefined, 'FAST'); pdf.setProperties({ title: brand.siteName, subject: kindLabels[current.kind], creator: brand.studioName }); blob = pdf.output('blob'); }
      else blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('تعذّر ترميز الصورة')), 'image/png'));
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `Alfuhud-${current.kind}-${size === 'pdf' ? 'A4' : size === 'story' ? '1080x1920' : '1080x1080'}.${size === 'pdf' ? 'pdf' : 'png'}`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); setLastBlob(blob); setDone(true); notify(size === 'pdf' ? 'ملف PDF جاهز وتم تنزيله، بهوية المنار' : 'تم حفظ الصورة بجودة عالية. شارك شغفك!');
    } catch (e) { setError(e instanceof Error && !e.message.includes('fetch') ? e.message : 'تعذّر التصدير. جرّب مرة أخرى أو اختر صورة محلية للفريق.'); } finally { setBusy(false); }
  }
  async function share() { if (!lastBlob) return; const file = new File([lastBlob], `Alfuhud-design.${size === 'pdf' ? 'pdf' : 'png'}`, { type: lastBlob.type }); try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ title: brand.siteName, text: brand.tagline, files: [file] }); else { const url = URL.createObjectURL(lastBlob); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); notify('تم تنزيل التصميم؛ يمكنك إرفاقه في واتساب أو فيسبوك'); } } catch (e) { if ((e as Error).name !== 'AbortError') notify('تعذّرت المشاركة. يمكنك رفع الملف المحفوظ مباشرة.', true); } }
  return <Modal title={`${brand.studioName} · صمّمها على ذوقك`} onClose={onClose} wide><div className="studio-layout"><div className="studio-controls"><div className="studio-control-section"><h3><Layers size={16} />ماذا تريد أن تصمّم؟</h3><select className="input" aria-label="نوع التصميم" value={current.kind} onChange={e => changeKind(e.target.value as ExportTarget['kind'])}>{Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{['fixtures', 'results', 'cards'].includes(current.kind) ? (
    <>
      <select
        className="input mt-2"
        aria-label="البطولة"
        value={current.id}
        onChange={e => {
          setCurrent({ ...current, id: Number(e.target.value), round: undefined });
          setDone(false);
        }}
      >
        {data.tournaments.map(t => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>

      {['fixtures', 'results'].includes(current.kind) && (() => {
        const tourneyRounds = Array.from(
          new Set(
            data.matches
              .filter(m => (!current.id || m.tournamentId === current.id) && m.round)
              .map(m => m.round)
          )
        );
        if (!tourneyRounds.length) return null;
        return (
          <select
            className="input mt-2"
            aria-label="الجولة أو الدور"
            value={current.round || 'all'}
            onChange={e => {
              setCurrent({
                ...current,
                round: e.target.value === 'all' ? undefined : e.target.value,
              });
              setDone(false);
            }}
          >
            <option value="all">كل الجولات المتاحة</option>
            {tourneyRounds.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        );
      })()}
    </>
  ) : current.kind === 'team' ? <select className="input mt-2" aria-label="الفريق" value={current.teamId ?? current.id} onChange={e => { const v = Number(e.target.value); setCurrent({ ...current, teamId: v, id: v }); setDone(false); }}>{data.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select> : current.kind === 'news' ? <select className="input mt-2" aria-label="الخبر" value={current.id} onChange={e => { setCurrent({ ...current, id: Number(e.target.value) }); setDone(false); }}>{data.news.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}</select> : current.kind === 'report' ? <select className="input mt-2" aria-label="المباراة للتقرير" value={current.id} onChange={e => { setCurrent({ ...current, id: Number(e.target.value) }); setDone(false); }}>{data.matches.filter(m => m.status === 'finished').map(m => <option key={m.id} value={m.id}>{data.teams.find(t => t.id === m.homeId)?.name} × {data.teams.find(t => t.id === m.awayId)?.name}</option>)}</select> : current.kind === 'table' ? <select className="input mt-2" aria-label="بطولة الجدول" value={current.id} onChange={e => { setCurrent({ ...current, id: Number(e.target.value), group: undefined }); setDone(false); }}>{data.tournaments.filter(t => t.format !== 'cup' && t.status !== 'archived').map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select> : current.kind === 'player' ? <select className="input mt-2" aria-label="اللاعب" value={current.id} onChange={e => { setCurrent({ ...current, id: Number(e.target.value) }); setDone(false); }}>{data.players.map(p => <option key={p.id} value={p.id}>{p.name} · {data.teams.find(t => t.id === p.teamId)?.name}</option>)}</select> : <select className="input mt-2" aria-label="المباراة" value={current.id} onChange={e => { const m = data.matches.find(m => m.id === Number(e.target.value)); setCurrent({ ...current, id: Number(e.target.value), teamId: m?.homeId }); setDone(false); }}>{data.matches.map(m => <option key={m.id} value={m.id}>{data.teams.find(t => t.id === m.homeId)?.name} × {data.teams.find(t => t.id === m.awayId)?.name}</option>)}</select>}{current.kind === 'lineup' && <select className="input mt-2" aria-label="فريق التشكيلة" value={current.teamId} onChange={e => { setCurrent({ ...current, teamId: Number(e.target.value) }); setDone(false); }}>{data.teams.filter(t => [selectedMatch?.homeId, selectedMatch?.awayId].includes(t.id)).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}</div>
      <div className="studio-control-section"><h3><Smartphone size={16} />المقاس المناسب لك</h3><div className="studio-sizes">{[{ id: 'post', label: 'منشور', sub: '1080 × 1080', icon: Image }, { id: 'story', label: 'قصة', sub: '1080 × 1920', icon: Smartphone }, { id: 'pdf', label: 'PDF · A4', sub: '210 × 297 مم', icon: FileText }].map(option => <button key={option.id} className={`size-option ${size === option.id ? 'active' : ''}`} onClick={() => { setSize(option.id); setDone(false); }}><span className={`size-shape ${option.id}`} /><strong>{option.label}</strong><span className="text-[8px] opacity-70" dir="ltr">{option.sub}</span></button>)}</div></div>
      <div className="studio-control-section"><h3><Palette size={16} />نمط التصميم</h3><div className="template-options">{[['modern', 'عصري'], ['classic', 'كلاسيكي'], ['dark', 'داكن']].map(([id, label]) => <button key={id} className={`template-option ${settings.template === id ? 'active' : ''}`} onClick={() => { setSettings({ ...themes[id], details: settings.details }); setDone(false); }}>{label}</button>)}</div></div>
      <div className="studio-control-section"><h3><SlidersHorizontal size={16} />الألوان والتفاصيل</h3><div className="grid grid-cols-3 gap-2">{[['background', 'الخلفية'], ['primary', 'الأساسي'], ['secondary', 'الثانوي']].map(([key, label]) => <label key={key} className="flex flex-col gap-1 text-[10px] muted"><span>{label}</span><input className="input !p-1 !h-9" type="color" value={String(settings[key as keyof PosterSettings])} onChange={e => update(key as keyof PosterSettings, e.target.value)} aria-label={`لون ${label}`} /></label>)}</div><label className="flex items-center gap-2 text-xs mt-3 cursor-pointer"><input type="checkbox" checked={settings.details} onChange={e => update('details', e.target.checked)} />إظهار التفاصيل والإحصاءات الإضافية</label></div>
      <div className="studio-watermark"><LockKeyhole size={17} /><div><strong className="block text-[11px]">هوية المنار. دائماً حاضرة.</strong><span className="text-[9px] opacity-75">علامة مائية مدمجة في كل تصميم، غير قابلة للإزالة.</span></div><ShieldCheck size={20} className="mr-auto" /></div>
      <div className="studio-download"><button className="btn btn-primary w-full" onClick={download} disabled={busy || (current.kind === 'lineup' && !data.lineups.some(l => l.matchId === current.id && l.teamId === current.teamId && l.positions.length === 11))}>{busy ? <Spinner /> : done ? <Check size={17} /> : <Download size={17} />}{busy ? 'نجهّز تصميمك…' : size === 'pdf' ? 'حفظ كملف PDF' : 'حفظ الصورة بجودة عالية'}</button>{current.kind === 'lineup' && !data.lineups.some(l => l.matchId === current.id && l.teamId === current.teamId && l.positions.length === 11) && <p className="text-[10px] gold mt-2">اختر مباراة تحتوي على تشكيلة مكتملة من 11 لاعباً.</p>}{done && <button className="btn btn-ghost w-full mt-2" onClick={share}><Share2 size={15} />مشاركة التصميم</button>}{error && <div className="form-error mt-3 flex items-start gap-2 text-xs" role="alert"><CircleAlert size={17} />{error}</div>}<p className="text-[9px] muted text-center mt-2 flex items-center justify-center gap-1"><Sparkles size={11} />تصميم جاهز لفيسبوك، واتساب وإنستغرام</p></div>
    </div><div className="flex flex-col gap-3 min-w-0"><div className="flex justify-between items-center text-[11px] muted"><span className="flex items-center gap-2"><span className="live-dot mint" />معاينة مباشرة</span><span>{kindLabels[current.kind]} <span className="opacity-40 mx-1">/</span> {size === 'pdf' ? 'A4' : size === 'story' ? 'ستوري' : 'منشور مربع'}</span></div><div className="studio-preview flex-1" ref={previewRef}><div className="poster-preview" style={{ width: 1080 * scale, height: height * scale }}><div style={{ position: 'absolute', top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: 'top left' }}><Poster data={data} target={current} settings={settings} size={size} /></div></div></div><div className="flex items-center justify-center gap-2 text-[10px] muted"><ShieldCheck size={13} className="mint" />دقة عالية · ألوان ثابتة · علامة المنار الرسمية</div></div></div>
    <div id="manar-capture" ref={hiddenRef} aria-hidden="true" style={{ position: 'fixed', left: 0, top: 0, width: 1080, height, zIndex: -1000, opacity: 0, pointerEvents: 'none', overflow: 'hidden' }}><Poster ref={captureRef} data={data} target={current} settings={settings} size={size} /></div>
  </Modal>;
}
