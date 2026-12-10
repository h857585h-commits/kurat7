import React, { useState, useEffect } from 'react';
import { useApp } from './context';
import { Bell, CheckCircle, Smartphone, AlertCircle, Loader2 } from 'lucide-react';
import { getPushState, subscribePush, unsubscribePush } from '@/lib/push.functions';
import { arabicDate } from '@/lib/stats';

function urlB64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const NotificationsView: React.FC = () => {
  const { data } = useApp();
  const [pushSupported, setPushSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
      setPushSupported(true);
      navigator.serviceWorker.register('/push-worker.js').then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          setIsSubscribed(!!sub);
        });
      }).catch(() => {});
    }
  }, []);

  const handleTogglePush = async () => {
    if (!pushSupported || loading) return;
    setLoading(true);
    setMessage(null);

    try {
      const reg = await navigator.serviceWorker.ready;

      if (isSubscribed) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
          await unsubscribePush({ data: { endpoint: sub.endpoint } });
        }
        setIsSubscribed(false);
        setMessage('تم إلغاء تفعيل إشعارات الهاتف');
      } else {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setMessage('يجب السماح بالإشعارات من إعدادات المتصفح');
          setLoading(false);
          return;
        }

        const state = await getPushState();
        if (!state.enabled || !state.publicKey) {
          setMessage('خدمة الإشعارات متوقفة مؤقتاً في النظام');
          setLoading(false);
          return;
        }

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ToUint8Array(state.publicKey)
        });

        const subJson = sub.toJSON();
        await subscribePush({
          data: {
            endpoint: sub.endpoint,
            keys: {
              p256dh: subJson.keys?.p256dh || '',
              auth: subJson.keys?.auth || ''
            },
            preferences: {
              matchEvents: true,
              news: true,
              announcements: true,
              reminders: true
            }
          }
        });

        setIsSubscribed(true);
        setMessage('تم تفعيل إشعارات الهاتف بنجاح!');
      }
    } catch {
      setMessage('حدث خطأ أثناء ضبط الإشعارات، حاول مجدداً');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto p-4" dir="rtl">
      {/* بطاقة تفعيل إشعارات الهاتف */}
      <div className="panel p-5 border border-mint/30 shadow-lg">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-mint/15 text-mint rounded-xl">
            <Smartphone className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold mb-1">إشعارات الهاتف وشاشة القفل</h3>
            <p className="text-sm muted mb-4">
              فعّل التنبيهات لتصلك الأهداف، الأحداث المباشرة، والأخبار العاجلة إلى شاشة هاتفك مباشرة حتى والموقع مغلق.
            </p>

            {pushSupported ? (
              <div className="space-y-2">
                <button
                  onClick={handleTogglePush}
                  disabled={loading}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all ${
                    isSubscribed
                      ? 'bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30'
                      : 'btn btn-primary font-bold'
                  }`}
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isSubscribed ? 'إلغاء تنبيهات الهاتف' : 'تفعيل إشعارات الهاتف الآن'}
                </button>
                {message && (
                  <p className="text-xs mint mt-2 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 inline" /> {message}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                <AlertCircle className="w-4 h-4 shrink-0" />
                متصفحك الحالي لا يدعم إشعارات الويب المباشرة (على الآيفون تأكد من إضافة الموقع للشاشة الرئيسية أولاً).
              </div>
            )}
          </div>
        </div>
      </div>

      {/* قائمة سجل الإشعارات مع عرض النص الفعلي والتاريخ */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold muted px-1">سجل التنبيهات الأخيرة</h4>
        {data.notifications && data.notifications.length > 0 ? (
          data.notifications.map((n: any) => (
            <div key={n.id} className="panel p-4 flex gap-3 items-start">
              <div className="p-2 rounded-lg bg-mint/10 text-mint shrink-0 mt-0.5">
                <Bell className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-relaxed">
                  {n.text || n.title || 'إشعار جديد من المنصة'}
                </p>
                {n.createdAt && (
                  <span className="text-[11px] muted mt-1.5 block">
                    {arabicDate(n.createdAt)}
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm muted text-center py-8">لا توجد إشعارات سابقة حتى الآن.</p>
        )}
      </div>
    </div>
  );
};
