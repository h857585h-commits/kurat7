'use client';
import { useState, useEffect, type ReactNode } from 'react';
import {
  Trophy, Users, Calendar, Newspaper, Sparkles, LogIn,
  LogOut, Plus, Shield, User, Menu, X, ArrowRight,
  TrendingUp, Activity, Sliders, ChevronDown, WifiOff,
} from 'lucide-react';
import { useApp } from './context';
import { Link, useRouter } from '@/lib/next-shims/navigation';
import { EntityForm, type FormState } from './forms';
import { AuthModal } from './auth-modal';
import { TeamCrest } from './ui';
import { InstallAppBanner } from './install-app';
import { resolveBranding } from '@/lib/brand';

export function Shell({ children }: { children: ReactNode }) {
  const { data, act, notify } = useApp();
  const router = useRouter();
  const [form, setForm] = useState<FormState | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [profile, setProfile] = useState(false);
  const [createMenu, setCreateMenu] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const me = data.me;
  const isSuper = me?.role === 'super';
  const isTeam = me?.role === 'team';
  const isReferee = me?.role === 'referee';
  const canPublishNews = isSuper || isTeam || Boolean(me?.permissions?.canPublishNews);
  const canEditMatches = isSuper || isReferee || Boolean(me?.permissions?.canEditMatches);
  const canCreate = isSuper || isTeam || isReferee || canPublishNews;

  const b = resolveBranding((data.branding || {}) as Record<string, string>);
  const myTeam = isTeam && me?.teamId ? data.teams.find(t => t.id === me.teamId) : null;
  const unreadCount = data.notifications?.filter(n => !n.read).length || 0;

  const nav = [
    { href: '/', label: 'الرئيسية', icon: Activity },
    { href: '/matches', label: 'المباريات', icon: Calendar },
    { href: '/tournaments', label: 'البطولات', icon: Trophy },
    { href: '/teams', label: 'الفرق', icon: Shield },
    { href: '/people', label: 'الأشخاص', icon: Users },
    { href: '/rp', label: 'تصنيف RP', icon: TrendingUp },
    { href: '/news', label: 'الأخبار', icon: Newspaper },
    { href: '/studio', label: 'استوديو المنار', icon: Sparkles },
    ...(isSuper ? [{ href: '/dashboard', label: 'لوحة التحكم', icon: Sliders }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#101c23] text-slate-100" dir="rtl">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:p-2 focus:bg-[#78dfab] focus:text-slate-900 focus:fixed focus:z-50">
        تجاوز إلى المحتوى الرئيسي
      </a>

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#101c23]/95 backdrop-blur-md border-b border-slate-700/50">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="md:hidden p-2 -mr-2 text-slate-300 hover:text-white"
                onClick={() => setNavOpen(!navOpen)}
                aria-label="القائمة الرئيسية"
              >
                {navOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
              <Link href="/" className="flex items-center gap-2.5">
                {b.logo ? (
                  <img src={b.logo} alt={b.siteName} className="h-9 w-auto max-w-[140px] object-contain" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#78dfab] to-[#e9ce83] p-0.5 flex items-center justify-center shadow-lg shadow-[#78dfab]/10">
                    <div className="w-full h-full bg-[#101c23] rounded-[10px] flex items-center justify-center">
                      <Shield size={18} className="text-[#78dfab]" />
                    </div>
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="font-bold text-base leading-tight text-white tracking-wide font-['Cairo']">
                    {b.siteName}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium -mt-0.5 font-['Tajawal']">
                    {b.tagline}
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1 font-['Cairo'] text-sm">
              {nav.map(item => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60 transition flex items-center gap-1.5 font-medium"
                  >
                    <Icon size={15} className="text-[#78dfab]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-2">
              {canCreate && (
                <div className="relative">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm flex items-center gap-1.5"
                    onClick={() => setCreateMenu(!createMenu)}
                  >
                    <Plus size={15} />
                    <span className="hidden sm:inline">إضافة</span>
                    <ChevronDown size={13} />
                  </button>
                  {createMenu && (
                    <div
                      className="absolute left-0 mt-2 w-48 bg-[#19272e] border border-slate-700/80 rounded-xl shadow-xl py-1 z-50 text-right text-xs"
                      onClick={() => setCreateMenu(false)}
                    >
                      {isSuper && (
                        <>
                          <button
                            type="button"
                            className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                            onClick={() => setForm({ type: 'tournament', initial: {} })}
                          >
                            <Trophy size={14} className="text-[#e9ce83]" />
                            <span>بطولة جديدة</span>
                          </button>
                          <button
                            type="button"
                            className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                            onClick={() => setForm({ type: 'team', initial: {} })}
                          >
                            <Shield size={14} className="text-[#78dfab]" />
                            <span>فريق جديد</span>
                          </button>
                          <button
                            type="button"
                            className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                            onClick={() => setForm({ type: 'referee', initial: {} })}
                          >
                            <User size={14} className="text-amber-400" />
                            <span>حكم جديد</span>
                          </button>
                        </>
                      )}
                      {(isSuper || isTeam) && (
                        <>
                          <button
                            type="button"
                            className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                            onClick={() => setForm({ type: 'player', initial: {} })}
                          >
                            <Users size={14} className="text-blue-400" />
                            <span>لاعب فردي</span>
                          </button>
                          <button
                            type="button"
                            className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                            onClick={() => setForm({ type: 'playersBulk', initial: {} })}
                          >
                            <Users size={14} className="text-[#78dfab]" />
                            <span>قائمة لاعبين (Bulk)</span>
                          </button>
                        </>
                      )}
                      {canEditMatches && (
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                          onClick={() => setForm({ type: 'match', initial: {} })}
                        >
                          <Calendar size={14} className="text-emerald-400" />
                          <span>مباراة جديدة</span>
                        </button>
                      )}
                      {canPublishNews && (
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-right hover:bg-slate-700/50 flex items-center gap-2"
                          onClick={() => setForm({ type: 'news', initial: {} })}
                        >
                          <Newspaper size={14} className="text-purple-400" />
                          <span>خبر جديد</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {me ? (
                <div className="relative">
                  <button
                    type="button"
                    className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-800/60 transition"
                    onClick={() => setProfile(!profile)}
                  >
                    {myTeam ? (
                      <TeamCrest team={myTeam} size={28} />
                    ) : me.avatar ? (
                      <img src={me.avatar} alt={me.name} className="w-7 h-7 rounded-full object-cover" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#78dfab]/20 text-[#78dfab] flex items-center justify-center text-xs font-bold">
                        {me.name.slice(0, 1)}
                      </div>
                    )}
                    <span className="hidden sm:inline text-xs font-medium text-slate-200 max-w-[100px] truncate">
                      {me.name}
                    </span>
                  </button>

                  {profile && (
                    <div
                      className="absolute left-0 mt-2 w-56 bg-[#19272e] border border-slate-700/80 rounded-xl shadow-xl py-2 z-50 text-right text-xs"
                      onClick={() => setProfile(false)}
                    >
                      <div className="px-3 py-2 border-b border-slate-700/50 mb-1">
                        <div className="font-bold text-white">{me.name}</div>
                        <div className="text-[11px] text-slate-400">{me.email}</div>
                        {myTeam && (
                          <div className="text-[10px] text-[#78dfab] mt-1 flex items-center gap-1">
                            <Shield size={11} /> مسؤول {myTeam.name}
                          </div>
                        )}
                      </div>
                      {isSuper && (
                        <Link href="/dashboard" className="w-full px-3 py-2 hover:bg-slate-700/50 flex items-center gap-2 text-slate-200">
                          <Sliders size={14} className="text-[#e9ce83]" /> لوحة تحكم الإدارة
                        </Link>
                      )}
                      {myTeam && (
                        <Link href={`/teams/${myTeam.id}`} className="w-full px-3 py-2 hover:bg-slate-700/50 flex items-center gap-2 text-slate-200">
                          <Shield size={14} className="text-[#78dfab]" /> صفحة فريقي
                        </Link>
                      )}
                      <button
                        type="button"
                        className="w-full px-3 py-2 text-right hover:bg-red-500/20 text-red-400 flex items-center gap-2 mt-1 border-t border-slate-700/50 pt-2"
                        onClick={async () => {
                          await act('logout');
                          router.refresh();
                        }}
                      >
                        <LogOut size={14} /> تسجيل الخروج
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm flex items-center gap-1.5"
                  onClick={() => setAuthOpen(true)}
                >
                  <LogIn size={15} />
                  <span>دخول</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile drawer */}
          {navOpen && (
            <div className="md:hidden border-t border-slate-700/50 bg-[#101c23] px-4 py-3 space-y-1">
              {nav.map(item => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setNavOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800/80 font-medium text-sm"
                  >
                    <Icon size={16} className="text-[#78dfab]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </header>

        {/* Database Warning Banner (Quiet & Polite) */}
        {data.dbError && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs px-4 py-2 flex items-center justify-between gap-2" role="alert">
            <div className="flex items-center gap-2">
              <span>⚠️ تعذّر الاتصال المؤقت بقاعدة البيانات. جاري التحديث التلقائي...</span>
            </div>
            <button
              type="button"
              className="text-[11px] underline hover:text-white"
              onClick={() => window.location.reload()}
            >
              إعادة التحميل
            </button>
          </div>
        )}

        {/* Offline notification */}
        {!isOnline && (
          <div className="bg-[#e9ce83]/15 border-b border-[#e9ce83]/30 text-[#e9ce83] text-xs px-4 py-2 flex items-center justify-center gap-2 font-medium" role="status">
            <WifiOff size={15} className="shrink-0" />
            <span>أنت تتصفح حالياً بدون اتصال بالإنترنت · يتم عرض آخر نسخة تم حفظها على هاتفك</span>
          </div>
        )}

        {/* Content */}
        <main className="page-content pb-20 md:pb-0" id="main-content">
          {children}
        </main>

        <InstallAppBanner />

        {/* Footer */}
        <footer className="mt-auto border-t border-slate-800 bg-[#0c161c] text-xs text-slate-400 py-6">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-right">
            <div>
              <p className="font-bold text-slate-300">{b.siteName}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{b.footerText}</p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <Link href="/about" className="hover:text-slate-200">من نحن</Link>
              <Link href="/rules" className="hover:text-slate-200">اللائحة</Link>
              <Link href="/contact" className="hover:text-slate-200">تواصل معنا</Link>
            </div>
          </div>
        </footer>
      </div>

      {form && <EntityForm state={form} onClose={() => setForm(null)} />}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
