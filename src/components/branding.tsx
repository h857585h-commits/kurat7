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
    const setLink = (rel: string, href: string) => {
      let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) { link = document.createElement('link'); link.rel = rel; document.head.appendChild(link); }
      link.href = href;
    };
    setLink('icon', b.favicon || '/icon.svg');
    setLink('apple-touch-icon', b.thumbnail || '/icon-180.png');
    const setMeta = (selector: string, attribute: 'property' | 'name', key: string, content: string) => {
      let meta = document.head.querySelector<HTMLMetaElement>(selector);
      if (!meta) { meta = document.createElement('meta'); meta.setAttribute(attribute, key); document.head.appendChild(meta); }
      meta.content = content;
    };
    if (b.ogImage) {
      setMeta('meta[property="og:image"]', 'property', 'og:image', b.ogImage);
      setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', b.ogImage);
    }
  }, [b.primary, b.secondary, b.background, b.panel, b.favicon, b.thumbnail, b.ogImage]);

  return null;
}
export function SiteBrand({ small = false }: { small?: boolean }) {
  const { data } = useApp();
  const b = resolveBranding(data.branding);
  return <div className="brand">
<img src={b.logo || '/logo.png'} onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo.png'; }} alt={`شعار ${b.siteName}`} width={small ? 34 : 42} height={small ? 38 : 46} className="shrink-0 object-contain" decoding="async" />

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
