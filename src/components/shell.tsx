'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from '@/lib/next-shims/link';
import { usePathname, useRouter } from '@/lib/next-shims/navigation';
import { House, CalendarDays, Shield, Trophy, ListOrdered, ChartNoAxesCombined, Newspaper, Palette, LayoutDashboard, Search, Bell, ChevronLeft, MapPin, Menu, X, ArrowLeft, LogOut, UserRound, Vote, Sparkles, Clock3, Archive, Heart, Users, ShieldCheck, MessagesSquare, Send, WifiOff } from 'lucide-react';
import { useApp } from './context';
import { ThemeToggle } from './theme-toggle';
import { TeamCrest } from './ui';
import { SiteBrand, SiteFooter } from './branding';
import { resolveBranding } from '@/lib/brand';

const navigation = [
  { key: 'matches', href: '/matches', label: 'المباريات', icon: CalendarDays },
  { key: 'teams', href: '/teams', label: 'الفرق الشعبية', icon: Shield },
  { key: 'tournaments', href: '/tournaments', label: 'البطولات', icon: Trophy },
  { key: 'standings', href: '/standings', label: 'جدول الترتيب', icon: ListOrdered },
  { key: 'statistics', href: '/statistics', label: 'الإحصاءات', icon: ChartNoAxesCombined },
  { key: 'news', href: '/news', label: 'الأخبار', icon: Newspaper },
  { key: 'polls', href: '/polls', label: 'استفتاءات الجماهير', icon: Vote },
  { key: 'social', href: '/social', label: 'الساحة', icon: MessagesSquare },
  { key: 'chat', href: '/social/chat', label: 'الرسائل', icon: Send },
  { key: 'people', href: '/people', label: 'الأصدقاء والمتابعون', icon: Users },
  { key: 'archive', href: '/archive', label: 'أرشيف المواسم', icon: Archive },
  { key: 'about', href: '/about', label: 'من نحن', icon: Heart },
];

export function Shell({ children }: { children: ReactNode }) {
  const { data, act, openExport, openLogin } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && (pathname === '/' || pathname.startsWith('/matches')) && data.matches.some(m => m.status === 'live')) {
        router.refresh();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [router, pathname, data.matches]);

  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [profile, setProfile] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('manar-search') || '[]') as string[];
    } catch {
      return [];
    }
  });

  const searchRef = useRef<HTMLDivElement>(null), inputRef = useRef<HTMLInputElement>(null), actionsRef = useRef<HTMLDivElement>(null);
  const brand = resolveBranding(data.branding);
  const permCount = Object.values(data.me?.permissions || {}).filter(Boolean).length;
  const showPanel = !!data.me && (data.me.role === 'super' || data.me.role === 'team' || permCount > 0);
  const liveCount = data.matches.filter(m => m.status === 'live').length;
  const label = navigation.find(n => n.href === pathname)?.label || (pathname.startsWith('/studio') ? 'استوديو التصميم' : pathname.startsWith('/admin') || pathname.startsWith('/team-admin') ? 'لوحة التحكم' : pathname.startsWith('/teams') ? 'تفاصيل الفريق' : pathname.startsWith('/matches') ? 'تفاصيل المباراة' : pathname.startsWith('/news') ? 'من أخبار الكرة' : pathname.startsWith('/players') ? 'بطاقة اللاعب' : brand.siteName);
  const navLabel = (n: { key: string; label: string }) => (data.labels?.[n.key] as string) || n.label;
  const unreadCount = data.notifications.filter(n => !n.read).length;
  const chatCount = Object.values(data.unreadConversations || {}).reduce((a, b) => a + b, 0);

  // Closing transient UI on navigation is derived state — React's recommended
  // "adjust state during render" pattern, which avoids an extra render pass.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobile(false);
    setProfile(false);
    setNotifications(false);
    setFocused(false);
  }

  useEffect(() => {
    document.body.classList.toggle('nav-open', mobile);
    return () => document.body.classList.remove('nav-open');
  }, [mobile]);

  useEffect(() => {
    const click = (e: PointerEvent) => {
      if (!searchRef.current?.contains(e.target as Node)) setFocused(false);
      if (!actionsRef.current?.contains(e.target as Node)) {
        setProfile(false);
        setNotifications(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setFocused(false);
        setMobile(false);
        setProfile(false);
        setNotifications(false);
      }
    };
    document.addEventListener('pointerdown', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', click);
      document.removeEventListener('keydown', key);
    };
  }, []);

  const normalize = (value: string) => value.replace(/[أإآ]/g, 'ا').replace(/[\u064B-\u0652]/g, '').toLowerCase();
  const q = normalize(query.trim());
  const teams = q ? data.teams.filter(t => normalize(t.name + ' ' + t.neighborhood).includes(q)).slice(0, 4) : [];
  const players = q ? data.players.filter(p => normalize(p.name).includes(q)).slice(0, 4) : [];
  const matches = q ? data.matches.filter(m => normalize(`${data.teams.find(t => t.id === m.homeId)?.name} ${data.teams.find(t => t.id === m.awayId)?.name}`).includes(q)).slice(0, 3) : [];

  function remember(value: string) {
    const next = [value, ...recent.filter(x => x !== value)].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem('manar-search', JSON.stringify(next));
    } catch {
      /* Storage is optional. */
    }
    setFocused(false);
    setQuery('');
  }

  return (
    <>
      <div className={`mobile-scrim ${mobile ? 'open' : ''}`} onClick={() => setMobile(false)} />
      <aside className={`sidebar ${mobile ? 'open' : ''}`} aria-label="القائمة الرئيسية">
        <Link href="/" aria-label="الصفحة الرئيسية">
          <SiteBrand />
        </Link>
        <button className="icon-btn mobile-menu !absolute !left-3 !top-6 !w-7 !h-7" onClick={() => setMobile(false)} aria-label="إغلاق القائمة">
          <X size={15} />
        </button>
        <div className="nav-label">عالم الكرة الشعبية</div>
        <nav>
          {navigation.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/')) ? 'active' : ''}`}
              aria-current={pathname === item.href ? 'page' : undefined}
            >
              <item.icon size={18} strokeWidth={1.65} />
              <span>{navLabel(item)}</span>
              {item.href === '/matches' && liveCount > 0 && <span className="nav-count">{liveCount} مباشر</span>}
              {item.href === '/social/chat' && chatCount > 0 && <span className="nav-count">{chatCount}</span>}
              {item.href === '/social' && data.posts.length > 0 && <span className="nav-count !bg-mint/15 !text-mint">{data.posts.length}</span>}
            </Link>
          ))}
        </nav>
        <div className="h-px bg-slate-600/30 mx-3 my-4" />
        <div className="nav-label !mt-0">مساحتك الخاصة</div>
        <Link href="/studio" className={`nav-item ${pathname === '/studio' ? 'active' : ''}`}>
          <Palette size={18} className="gold" strokeWidth={1.65} />
          <span>استوديو التصميم</span>
          <span className="badge badge-gold !text-[8px] !px-1.5 mr-auto">جديد</span>
        </Link>
        {showPanel && (
          <Link href={data.me?.role === 'team' ? '/team-admin' : '/admin'} className={`nav-item ${pathname.startsWith('/admin') || pathname.startsWith('/team-admin') ? 'active' : ''}`}>
            <LayoutDashboard size={18} strokeWidth={1.65} />
            <span>لوحة التحكم</span>
            {permCount > 0 && <span className="nav-count !bg-mint/15 !text-mint">{permCount}</span>}
          </Link>
        )}
        <div className="sidebar-bottom">
          <div className="studio-promo">
            <div className="flex items-center gap-2 gold mb-2">
              <Sparkles size={18} />
              <span className="text-xs font-bold">شغفك يستاهل بوستر</span>
            </div>
            <p className="text-[11px] text-[#a3b7aa] leading-6 mb-3">جدول فريقك، تشكيلتك، أو مواجهة الديربي… صمّمها وشاركها.</p>
            <button className="btn btn-gold btn-sm w-full" onClick={() => openExport({ kind: 'match' })}>
              {brand.studioName}
              <ArrowLeft size={14} />
            </button>
          </div>
          <div className="sidebar-footer">
            <MapPin size={12} />
            {brand.location} <span className="opacity-40 mx-1">|</span>
            <Heart size={11} className="mint" />
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMobile(true)} aria-label="فتح القائمة">
            <Menu size={19} />
          </button>
          <div className="flex items-center gap-2 text-xs shrink-0">
            <House size={15} className="muted" />
            <Link href="/" className="muted">الرئيسية</Link>
            <ChevronLeft size={12} className="opacity-40" />
            <span className="font-semibold">{label}</span>
          </div>

          <div className="search-wrap" ref={searchRef}>
            <div className="search-input">
              <Search size={16} />
              <input
                ref={inputRef}
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  setFocused(true);
                }}
                onFocus={() => setFocused(true)}
                placeholder="ابحث عن فريق، لاعب، أو مباراة…"
                aria-label={`البحث في ${brand.siteName}`}
              />
              <kbd>⌘ K</kbd>
            </div>
            {focused && (
              <div className="search-results">
                {q ? (
                  <>
                    {teams.length > 0 && <div className="eyebrow muted px-2 py-1">الفرق</div>}
                    {teams.map(t => (
                      <Link key={t.id} href={`/teams/${t.id}`} className="search-result" onClick={() => remember(t.name)}>
                        <TeamCrest team={t} size={25} />
                        <span>{t.name}</span>
                        <span className="muted text-[10px] mr-auto">{t.neighborhood}</span>
                      </Link>
                    ))}
                    {players.length > 0 && <div className="eyebrow muted px-2 py-1">اللاعبون</div>}
                    {players.map(p => (
                      <Link key={p.id} href={`/players/${p.id}`} className="search-result" onClick={() => remember(p.name)}>
                        <UserRound size={17} className="mint" />
                        {p.name}
                        <span className="muted text-[10px] mr-auto">#{p.number}</span>
                      </Link>
                    ))}
                    {matches.map(m => (
                      <Link key={m.id} href={`/matches/${m.id}`} className="search-result" onClick={() => remember(query)}>
                        <CalendarDays size={16} className="gold" />
                        {data.teams.find(t => t.id === m.homeId)?.name} × {data.teams.find(t => t.id === m.awayId)?.name}
                      </Link>
                    ))}
                    {!teams.length && !players.length && !matches.length && (
                      <div className="p-4 text-center muted text-xs">لم نجد نتائج. ابحث باسم فريق أو لاعب.</div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="eyebrow muted px-2 py-2">{recent.length ? 'بحثت عنه مؤخراً' : 'اكتشف فرقنا'}</div>
                    {(recent.length ? recent : data.teams.slice(0, 3).map(team => team.name)).map(value => (
                      <button key={value} className="search-result w-full" onClick={() => setQuery(value)}>
                        <Clock3 size={14} />
                        {value}
                        <Search size={12} className="mr-auto opacity-40" />
                      </button>
                    ))}
                    <div className="text-[9px] muted px-2 pt-3">ابحث بالاسم أو الحي. النتائج تظهر مباشرة.</div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="topbar-actions flex items-center gap-4 relative" ref={actionsRef}>
            <ThemeToggle />
            <div className="topbar-location flex items-center gap-2 text-[10px] muted whitespace-nowrap">
              <span className="live-dot mint !w-1 !h-1" />
              {brand.tagline}
            </div>
            <Link href="/notifications" className="icon-btn relative" aria-label={`الإشعارات (${unreadCount} غير مقروء)`} title="الإشعارات">
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#e98080] text-[9px] text-[#2a0d0d] font-bold flex items-center justify-center num">
                  {unreadCount}
                </span>
              )}
            </Link>
            <div className="relative notification-button" hidden>
              <button
                className="icon-btn relative"
                aria-label="آخر الأخبار"
                aria-expanded={notifications}
                onClick={() => {
                  setNotifications(!notifications);
                  setProfile(false);
                }}
              >
                <Bell size={17} />
                <span className="notification-dot" />
              </button>
              {notifications && (
                <div className="profile-menu panel !w-72 !left-0">
                  <div className="p-2 font-bold text-sm flex gap-2">
                    <Bell size={16} className="gold" />
                    آخر أخبار ملاعبنا
                  </div>
                  {data.news.slice(0, 3).map(n => (
                    <Link key={n.id} href={`/news/${n.id}`} onClick={() => setNotifications(false)} className="!items-start">
                      <Newspaper size={15} className="mint mt-1" />
                      <span className="leading-6">{n.title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="h-7 w-px bg-slate-600/40" />
            <button
              className="flex items-center gap-2.5 text-right"
              onClick={() => {
                if (!data.me) openLogin();
                else {
                  setProfile(!profile);
                  setNotifications(false);
                }
              }}
              aria-label={data.me ? 'قائمة الحساب' : 'تسجيل الدخول'}
            >
              <div className="avatar overflow-hidden">
                {data.me?.avatar ? <img src={data.me.avatar} alt="" className="w-full h-full object-cover" /> : data.me?.name.slice(0, 1) || <UserRound size={17} />}
              </div>
              <div className="profile-label">
                <div className="text-[11px] font-bold">{data.me ? `أهلاً، ${data.me.name}` : 'حسابي'}</div>
                <div className="text-[9px] muted">
                  {data.me?.role === 'super' ? 'مدير المنصة' : data.me?.role === 'team' ? 'إداري الفريق' : data.me ? 'من جماهير المنار' : 'تسجيل الدخول'}
                </div>
              </div>
              <ChevronLeft size={12} className="muted profile-label" />
            </button>
            {profile && (
              <div className="profile-menu panel">
                <Link href="/profile">
                  <UserRound size={16} />
                  ملفي وإعدادات حسابي
                </Link>
                {permCount > 0 && (
                  <Link href="/admin" className="mint">
                    <ShieldCheck size={16} />
                    {permCount} صلاحية ممنوحة لك
                  </Link>
                )}
                <Link href={data.me?.role === 'team' ? '/team-admin' : '/admin'}>
                  <LayoutDashboard size={16} />
                  لوحة التحكم
                </Link>
                <div className="h-px bg-slate-600/40 my-1 mx-2" />
                <button
                  onClick={async () => {
                    await act('logout');
                    setProfile(false);
                  }}
                >
                  <LogOut size={16} />
                  تسجيل الخروج
                </button>
              </div>
            )}
          </div>
        </header>

        {data.dbError && (
          <div className="db-warning" role="alert">
            <div>
              <strong className="text-sm">⚠️ الموقع يعمل، لكن قاعدة البيانات غير موصولة</strong>
              <p className="text-[11px] leading-7 mt-1">
                لهذا السبب تظهر صفحات فارغة أو {'This page couldn\'t load'} على Vercel/Netlify. أضِف متغيّر البيئة <code dir="ltr">DATABASE_URL</code> ثم أعد النشر.
              </p>
              <p className="text-[10px] muted mt-1" dir="ltr">
                {data.dbError}
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <a className="btn btn-secondary btn-sm" href="/api/health" target="_blank" rel="noopener noreferrer">
                فحص الاتصال
              </a>
              <a className="btn btn-ghost btn-sm" href="/setup">
                معالج الإطلاق
              </a>
            </div>
          </div>
        )}

        {!isOnline && (
          <div className="bg-[#e9ce83]/15 border-b border-[#e9ce83]/30 text-[#e9ce83] text-xs px-4 py-2 flex items-center justify-center gap-2 font-medium" role="status">
            <WifiOff size={15} className="shrink-0" />
            <span>أنت تتصفح حالياً بدون اتصال بالإنترنت · يتم عرض آخر نسخة تم حفظها على هاتفك</span>
          </div>
        )}

        <main className="page-content pb-20 md:pb-0" id="main-content">
          {children}
          <SiteFooter />
        </main>

        {/* شريط التنقل السفلي للهواتف */}
        <nav className="mobile-bottom-bar md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#102027]/95 backdrop-blur-md border-t border-[#26373f] flex items-center justify-around px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.4)]" aria-label="التنقل السريع">
          <Link href="/matches" className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors ${pathname.startsWith('/matches') ? 'text-mint font-bold' : 'text-[#8ea4ad] hover:text-white'}`}>
            <CalendarDays size={20} strokeWidth={pathname.startsWith('/matches') ? 2.4 : 1.7} />
            <span className="text-[10px]">المباريات</span>
          </Link>
          <Link href="/standings" className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors ${pathname.startsWith('/standings') ? 'text-mint font-bold' : 'text-[#8ea4ad] hover:text-white'}`}>
            <ListOrdered size={20} strokeWidth={pathname.startsWith('/standings') ? 2.4 : 1.7} />
            <span className="text-[10px]">الترتيب</span>
          </Link>
          <Link href="/news" className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors ${pathname.startsWith('/news') ? 'text-mint font-bold' : 'text-[#8ea4ad] hover:text-white'}`}>
            <Newspaper size={20} strokeWidth={pathname.startsWith('/news') ? 2.4 : 1.7} />
            <span className="text-[10px]">الأخبار</span>
          </Link>
          <Link href="/statistics" className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg transition-colors ${pathname.startsWith('/statistics') ? 'text-mint font-bold' : 'text-[#8ea4ad] hover:text-white'}`}>
            <ChartNoAxesCombined size={20} strokeWidth={pathname.startsWith('/statistics') ? 2.4 : 1.7} />
            <span className="text-[10px]">الإحصاءات</span>
          </Link>
          <button onClick={() => setMobile(true)} className="flex flex-col items-center gap-1 py-1 px-2.5 rounded-lg text-[#8ea4ad] hover:text-white transition-colors" aria-label="المزيد من القوائم">
            <Menu size={20} strokeWidth={1.7} />
            <span className="text-[10px]">المزيد</span>
          </button>
        </nav>
      </div>
    </>
  );
}
