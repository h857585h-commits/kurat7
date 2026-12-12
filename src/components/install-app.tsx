'use client';
import { useEffect, useState } from 'react';
import { Smartphone, Download, Share, SquarePlus, X, BellRing, Sparkles } from 'lucide-react';
import { Modal } from './ui';
import { useApp } from './context';
import { resolveBranding } from '@/lib/brand';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallAppBanner() {
  const { data } = useApp();
  const brand = resolveBranding(data.branding);
  const [deferred, setDeferred] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [help, setHelp] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    // فحص ما إذا كان التطبيق مثبتاً مسبقاً
    const standalone = window.matchMedia('(display-mode: standalone)').matches || 
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);

    // فحص إذا كان المستخدم قد أغلق اللافتة مسبقاً في هذه الجلسة
    if (sessionStorage.getItem('pwa_dismissed') === 'true') {
      setDismissed(true);
    }

    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as PromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || dismissed) return null;

  async function install() {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setDeferred(null);
      return;
    }
    setHelp(true);
  }

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem('pwa_dismissed', 'true');
  }

  return (
    <>
      {/* اللافتة المنبثقة الأنيقة أسفل الشاشة (فوق البار السفلي للموبايل) */}
      <div 
        dir="rtl"
        className="fixed bottom-20 md:bottom-6 inset-x-4 max-w-md mx-auto z-40 animate-in fade-in slide-in-from-bottom-5 duration-300"
      >
        <div className="bg-[#122822]/95 backdrop-blur-md border border-mint/30 rounded-2xl p-4 shadow-2xl shadow-black/60 flex items-center gap-3.5">
          {/* أيقونة مميزة ومتحركة */}
          <div className="relative shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-mint/20 to-gold/10 border border-mint/40 flex items-center justify-center text-mint">
            <Smartphone className="w-6 h-6 animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-mint opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-mint"></span>
            </span>
          </div>

          {/* نصوص المشجع */}
          <div className="flex-1 min-w-0 text-right">
            <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
              <span>تطبيق {brand.siteName}</span>
              <span className="text-[10px] text-mint bg-mint/15 px-1.5 py-0.5 rounded font-mono">PWA</span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              ثبّته بجهازك لنتائج وأهداف وإشعارات فورية!
            </p>
          </div>

          {/* أزرار الإجراء */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={install}
              className="bg-mint hover:bg-mint/90 text-[#0c1c17] font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-mint/20 transition-transform active:scale-95"
            >
              <Download size={13} />
              <span>تثبيت</span>
            </button>
            <button
              onClick={handleDismiss}
              className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg transition-colors"
              aria-label="إغلاق"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* نافذة المساعدة لأجهزة iPhone أو المتصفحات التي تحتاج خطوة يدوية */}
      {help && (
        <Modal title={`تثبيت تطبيق ${brand.siteName}`} onClose={() => setHelp(false)}>
          <div className="p-2 space-y-4 text-right" dir="rtl">
            <div className="flex items-center gap-3 p-3 bg-mint/10 border border-mint/20 rounded-xl">
              <Sparkles className="w-5 h-5 text-mint shrink-0" />
              <p className="text-xs leading-relaxed text-foreground">
                التطبيق خفيف جداً، لا يستهلك ذاكرة ويعمل مباشرة من شاشتك الرئيسية.
              </p>
            </div>

            {ios ? (
              <ol className="flex flex-col gap-3 text-xs leading-6 text-muted-foreground">
                <li className="flex items-center gap-2.5">
                  <Share size={16} className="text-mint shrink-0" />
                  <span>اضغط على زر المشاركة <b>(Share)</b> في أسفل شاشة Safari.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <SquarePlus size={16} className="text-mint shrink-0" />
                  <span>اختر من القائمة: <b>إضافة إلى الصفحة الرئيسية (Add to Home Screen)</b>.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Download size={16} className="text-gold shrink-0" />
                  <span>اضغط <b>إضافة (Add)</b> وستجد أيقونة المنصة جاهزة على هاتفك.</span>
                </li>
              </ol>
            ) : (
              <ol className="flex flex-col gap-3 text-xs leading-6 text-muted-foreground">
                <li className="flex items-center gap-2.5">
                  <Share size={16} className="text-mint shrink-0" />
                  <span>اضغط على النقاط الثلاث <b>(⋮)</b> في أعلى متصفح Chrome.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <SquarePlus size={16} className="text-mint shrink-0" />
                  <span>اختر <b>تثبيت التطبيق (Install App)</b> أو إضافة للشاشة.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Download size={16} className="text-gold shrink-0" />
                  <span>أكّد التثبيت وستفتح المنصة كتطبيق مستقل وسريع.</span>
                </li>
              </ol>
            )}

            <button 
              className="btn btn-primary w-full mt-4" 
              onClick={() => setHelp(false)}
            >
              فهمت ذلك
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
