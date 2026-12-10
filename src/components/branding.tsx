'use client';
import { useEffect } from 'react';
import { useApp } from './context';
import { useRouterState } from '@tanstack/react-router';
import { resolveBranding } from '@/lib/brand';

/**
 * Applies developer-controlled branding (name, logo, colours, favicon, footer)
 * to the running page. CSS variables are also inlined server-side for first paint.
 */
export function BrandingEffects() {
  const { data } = useApp();
  const b = resolveBranding(data.branding);
  
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (b.primary) root.style.setProperty('--mint', b.primary);
    if (b.secondary) root.style.setProperty('--gold', b.secondary);
    if (root.dataset.theme !== 'light') {
      if (b.background) root.style.setProperty('--bg', b.background);
      if (b.panel) root.style.setProperty('--panel', b.panel);
    }
  }, [b.primary, b.secondary, b.background, b.panel]);

  return null;
}
export function SiteBrand({ small = false }: { small?: boolean }) {
  const { data } = useApp();
  const b = resolveBranding(data.branding);
  return <div className="brand">
<img src="/logo.png" alt={`شعار ${b.siteName}`} width={small ? 34 : 42} height={small ? 38 : 46} className="shrink-0 object-contain" />

    <div className="min-w-0">
      <div className="brand-name whitespace-normal leading-7">{b.siteName}</div>
      <div className="brand-sub">{b.siteNameEn}</div>
    </div>
  </div>;
}

export function SiteFooter() {
  const { data } = useApp();
  const b = resolveBranding(data.branding);
  const year = new Date().getFullYear();
  return <footer className="site-footer">
    <span>{b.footerText?.trim() || `© ${year} ${b.siteName}. جميع الحقوق محفوظة.`}</span>
    {b.contact?.trim() && <a href={b.contact.trim().startsWith('mailto') || b.contact.includes('@') ? `mailto:${b.contact.trim()}` : b.contact.trim()} className="flex items-center gap-1.5 hover:text-mint">تواصل معنا · {b.contact.trim()}</a>}
    <span className="flex items-center gap-1.5"><span className="live-dot mint" />{b.tagline}</span>
  </footer>;
}
