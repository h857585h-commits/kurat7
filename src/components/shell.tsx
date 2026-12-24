'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from '@/lib/next-shims/link';
import { usePathname, useRouter } from '@/lib/next-shims/navigation';
import { House, CalendarDays, Shield, Trophy, ListOrdered, ChartNoAxesCombined, Newspaper, Palette, LayoutDashboard, Search, Bell, ArrowLeftRight, ChevronLeft, MapPin, Menu, X, ArrowLeft, LogOut, UserRound, Vote, Sparkles, Clock3, Archive, Heart, Users, ShieldCheck, MessagesSquare, Send, WifiOff, Brain } from 'lucide-react';
import { useApp } from './context';
import { ThemeToggle } from './theme-toggle';
import { TeamCrest } from './ui';
import { SiteBrand, SiteFooter } from './branding';
import { resolveBranding } from '@/lib/brand';

const navigation = [
  { key: 'matches', href: '/matches', label: 'المباريات', icon: CalendarDays },
  { key: 'teams', href: '/teams', label: 'الفرق الشعبية', icon: Shield },
  { key: 'transfers', href: '/transfers', label: 'الانتقالات', icon: ArrowLeftRight },
  { key: 'staff', href: '/staff', label: 'الأجهزة الفنية والحكام', icon: Users },
  { key: 'tournaments', href: '/tournaments', label: 'البطولات', icon: Trophy },
  { key: 'standings', href: '/standings', label: 'جدول الترتيب', icon: ListOrdered },
  { key: 'statistics', href: '/statistics', label: 'الإحصاءات', icon: ChartNoAxesCombined },
  { key: 'quiz', href: '/quiz', label: 'مسابقة المعلومات', icon: Brain },
  { key: 'news', href: '/news', label: 'الأخبار', icon: Newspaper },
  { key: 'notifications', href: '/notifications', label: 'الإشعارات', icon: Bell },
  { key: 'polls', href: '/polls', label: 'استفتاءات الجماهير', icon: Vote },
  { key: 'social', href: '/social', label: 'الساحة', icon: MessagesSquare },
  { key: 'chat', href: '/social/chat', label: 'الرسائل', icon: Send },
  { key: 'people', href: '/people', label: 'الأصدقاء والمتابعون', icon: Users },
  { key: 'archive', href: '/archive', label: 'أرشيف المواسم', icon: Archive },
  { key: 'about', href: '/about', label: 'من نحن', icon: Heart },
];

const mobileBottomNav = [
  { key: 'matches', href: '/matches', label: 'المباريات', icon: CalendarDays },
  { key: 'standings', href: '/standings', label: 'الترتيب', icon: ListOrdered },
  { key: 'news', href: '/news', label: 'الأخبار', icon: Newspaper },
  { key: 'statistics', href: '/statistics', label: 'الإحصاءات', icon: ChartNoAxesCombined },
  { key: 'quiz', href: '/quiz', label: 'المسابقة', icon: Brain },
];

export function Shell({ children }: { children: ReactNode }) {
  const { data, act, openExport, openLogin } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const profileRef = useRef<HTMLDivElement>(null);
  const b = resolveBranding(data.branding);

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

  useEffect(() => {
    setMobile(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfile(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const me = data.me;
  const unreadNotifications = data.notifications?.filter(notification => !notification.read).length ?? 0;
  const isSuper = me?.role === 'super';
  const isTeam = me?.role === 'team';
  const isHidden = (key: string) => !isSuper && data.labels?.[`hide_${key}`] === '1';

  const searchResults = search.trim().length > 1
    ? [
        ...data.teams.filter(t => t.name.includes(search.trim()) || t.neighborhood.includes(search.trim())).slice(0, 3).map(t => ({
          kind: 'فريق',
          title: t.name,
          subtitle: t.neighborhood,
          href: `/teams/${t.id}`,
        })),
        ...data.tournaments.filter(t => t.name.includes(search.trim())).slice(0, 2).map(t => ({
          kind: 'بطولة',
          title: t.name,
          subtitle: `موسم ${t.season}`,
          href: `/tournaments/${t.id}`,
        })),
        ...data.matches.filter(m => {
          const ht = data.teams.find(t => t.id === m.homeId)?.name || '';
          const at = data.teams.find(t => t.id === m.awayId)?.name || '';
          return ht.includes(search.trim()) || at.includes(search.trim());
        }).slice(0, 3).map(m => {
          const ht = data.teams.find(t => t.id === m.homeId)?.name || 'فريق';
          const at = data.teams.find(t => t.id === m.awayId)?.name || 'فريق';
          return {
            kind: 'مباراة',
            title: `${ht} × ${at}`,
            subtitle: m.stadium || m.round || 'مواجهة دورية',
            href: `/matches/${m.id}`,
          };
        }),
      ]
    : [];

  return (
    <>
      {/* خلفية معتمة للموبايل */}
      <div
        className={`drawer-backdrop ${mobile ? 'open' : ''}`}
        onClick={() => setMobile(false)}
        aria-hidden="true"
      />

      {/* الشريط الجانبي (سطح المكتب + درج الموبايل) */}
      <aside
        id="main-nav"
        className={`app-sidebar ${mobile ? 'open' : ''}`}
        aria-label="التنقل الرئيسي"
      >
        <div className="sidebar-brand-wrapper">
          <SiteBrand />
          <button
            type="button"
            className="md:hidden p-2 text-slate-400 hover:text-white"
            onClick={() => setMobile(false)}
            aria-label="إغلاق القائمة"
          >
            <X size={20} />
          </button>
        </div>

        {/* روابط التنقل الرئيسية */}
        <nav className="sidebar-nav">
          <Link
            href="/"
            className={`sidebar-link ${pathname === '/' ? 'active' : ''}`}
          >
            <House size={18} />
            <span>الرئيسية</span>
          </Link>

          <div className="sidebar-section-title">المنافسات والفرق</div>
          {navigation.slice(0, 5).filter(item => !isHidden(item.key)).map(item => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`sidebar-link ${active ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="sidebar-section-title">المجتمع والجمهور</div>
          {navigation.slice(5).filter(item => !isHidden(item.key)).map(item => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`sidebar-link ${active ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="sidebar-section-title">أدوات وإدارة</div>
          <Link
            href="/studio"
            className={`sidebar-link ${pathname.startsWith('/studio') ? 'active' : ''}`}
          >
            <Palette size={18} />
            <span>استوديو المنار</span>
          </Link>

          {isSuper && (
            <Link
              href="/admin"
              className={`sidebar-link ${pathname.startsWith('/admin') ? 'active' : ''}`}
            >
              <LayoutDashboard size={18} />
              <span>لوحة المطور</span>
            </Link>
          )}

          {isTeam && (
            <Link
              href="/team-admin"
              className={`sidebar-link ${pathname.startsWith('/team-admin') ? 'active' : ''}`}
            >
              <ShieldCheck size={18} />
              <span>إدارة فريقي</span>
            </Link>
          )}
        </nav>

        {/* بطاقة الحساب أسفل الشريط الجانبي */}
        <div className="sidebar-footer">
          {me ? (
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-800/40 border border-slate-700/40">
              <Link href="/profile" className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-mint/20 text-mint font-bold flex items-center justify-center text-xs shrink-0">
                  {me.name.charAt(0)}
                </div>
                <div className="truncate text-xs">
                  <p className="font-semibold text-slate-200 truncate">{me.name}</p>
                  <p className="text-[10px] text-slate-400">
                    {me.role === 'super' ? 'مدير المنصة' : me.role === 'team' ? 'مسؤول فريق' : 'عضو'}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
                title="تسجيل الخروج"
                onClick={async () => {
                  await act('user.logout');
                  router.refresh();
                }}
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary w-full text-xs py-2"
              onClick={openLogin}
            >
              <UserRound size={15} />
              <span>تسجيل الدخول</span>
            </button>
          )}
        </div>
      </aside>

      {/* المحتوى الرئيسي */}
      <div className="app-main">
        {/* شريط الرأس العلوي */}
        <header className="app-header">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="md:hidden p-2 -mr-2 text-slate-300 hover:text-white"
              onClick={() => setMobile(true)}
              aria-label="فتح القائمة"
            >
              <Menu size={22} />
            </button>
            <div className="md:hidden">
              <SiteBrand />
            </div>
          </div>

          {/* محرك البحث العلوي السريع */}
          <div className="relative flex-1 max-w-md mx-2 hidden sm:block">
            <div className="relative">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="search"
                className="input !py-1.5 !pr-9 !pl-3 text-xs w-full bg-slate-800/40 border-slate-700/50 focus:border-mint/60"
                placeholder="ابحث عن فريق، بطولة، أو مباراة..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                onFocus={() => setSearchOpen(true)}
              />
            </div>

            {searchOpen && searchResults.length > 0 && (
              <div className="absolute top-full mt-1.5 right-0 left-0 bg-[#0f1d24] border border-slate-700/80 rounded-xl shadow-2xl p-2 z-50 space-y-1 max-h-80 overflow-y-auto">
                {searchResults.map((res, idx) => (
                  <Link
                    key={idx}
                    href={res.href}
                    onClick={() => { setSearchOpen(false); setSearch(''); }}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/60 transition-colors text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-200">{res.title}</p>
                      <p className="text-[10px] text-slate-400">{res.subtitle}</p>
                    </div>
                    <span className="badge badge-muted text-[9px]">{res.kind}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {me && <Link
              href="/notifications"
              className={`icon-btn notification-button relative ${pathname.startsWith('/notifications') ? 'text-mint border-mint/40' : ''}`}
              aria-label={unreadNotifications ? `الإشعارات، ${unreadNotifications} غير مقروءة` : 'الإشعارات'}
              title={unreadNotifications ? `الإشعارات (${unreadNotifications} غير مقروءة)` : 'الإشعارات'}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadNotifications > 0 && <span className="notification-count" aria-hidden="true">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>}
            </Link>}
            <ThemeToggle />
            {me ? (
              <Link
                href="/profile"
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-800/60 text-xs font-semibold text-slate-200"
              >
                <div className="w-7 h-7 rounded-full bg-mint/20 text-mint font-bold flex items-center justify-center text-xs">
                  {me.name.charAt(0)}
                </div>
                <span className="hidden md:inline">{me.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm text-xs"
                onClick={openLogin}
              >
                دخول
              </button>
            )}
          </div>
        </header>

        {/* اتصال البيانات: إعادة محاولة فعلية دون مسح آخر نسخة محفوظة */}
        {data.dbError && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs px-4 py-2 flex items-center justify-between gap-2" role="alert">
            <div className="flex items-center gap-2">
              <span>{data.fromCache ? '⚠️ تعذّر الاتصال بقاعدة البيانات. نعرض آخر نسخة محفوظة ونعيد المحاولة تلقائياً.' : '⚠️ تعذّر الاتصال بقاعدة البيانات. نعيد المحاولة تلقائياً.'}</span>
            </div>
            <button
              type="button"
              className="text-[11px] underline hover:text-white"
              onClick={() => router.refresh()}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {/* شريط العمل بدون اتصال */}
        {!isOnline && (
          <div className="bg-[#e9ce83]/15 border-b border-[#e9ce83]/30 text-[#e9ce83] text-xs px-4 py-2 flex items-center justify-center gap-2 font-medium" role="status">
            <WifiOff size={15} className="shrink-0" />
            <span>أنت تتصفح حالياً بدون اتصال بالإنترنت · يتم عرض آخر نسخة تم حفظها على هاتفك</span>
          </div>
        )}

        {/* المحتوى الرئيسي للموقع */}
        <main className="page-content pb-20 md:pb-0" id="main-content">
          {children}
          <SiteFooter />
        </main>

        {/* شريط التنقل السفلي للهواتف */}
        <nav className="mobile-bottom-bar md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#102027]/95 backdrop-blur-md border-t border-[#26373f] flex items-center justify-around px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.4)]" aria-label="التنقل السريع">
          {mobileBottomNav.filter(item => !isHidden(item.key)).map(item => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors ${active ? 'text-mint font-bold' : 'text-[#8ea4ad] hover:text-white'}`}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 1.7} />
                <span className="text-[10px]">{item.label}</span>
              </Link>
            );
          })}
          <button onClick={() => setMobile(true)} className="flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg text-[#8ea4ad] hover:text-white transition-colors" aria-label="المزيد من القوائم">
            <Menu size={20} strokeWidth={1.7} />
            <span className="text-[10px]">المزيد</span>
          </button>
        </nav>
      </div>
    </>
  );
}
