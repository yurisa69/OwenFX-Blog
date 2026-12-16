'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createAdminClient } from '@/lib/supabase/admin-client';
import AdminThemeToggle from './AdminThemeToggle';
import { useScrollLock } from '@/lib/use-scroll-lock';

type NavItem = {
  label: string;
  href: string | null;
  icon: string;
};

const iconPaths: Record<string, React.ReactNode> = {
  home: <><path d="M4.2 10.8 12 3.6l7.8 7.2"/><path d="M6 9.4V19a1.8 1.8 0 0 0 1.8 1.8h8.4A1.8 1.8 0 0 0 18 19V9.4"/><path d="M9.6 20.8v-5.4h4.8v5.4"/></>,
  file: <><path d="M13.8 3H7.2A1.8 1.8 0 0 0 5.4 4.8v14.4a1.8 1.8 0 0 0 1.8 1.8h9.6a1.8 1.8 0 0 0 1.8-1.8V8.4Z"/><path d="M13.8 3v5.4h4.8M8.8 12.6h6.4M8.8 16.2h6.4"/></>,
  sync: <><path d="M20.2 12a8.2 8.2 0 1 1-2.4-5.8"/><path d="M20.4 3.2v4.6h-4.6"/></>,
  spark: <><path d="M11 3.4 12.6 8l4.6 1.6-4.6 1.6L11 15.8l-1.6-4.6L4.8 9.6 9.4 8Z"/><path d="M18.6 14.6l.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z"/></>,
  grid: <><rect x="3.8" y="3.8" width="7" height="7" rx="2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2"/></>,
  image: <><rect x="3.6" y="4.8" width="16.8" height="14.4" rx="2.2"/><circle cx="9" cy="9.6" r="1.9"/><path d="m4.6 17.4 4.7-4.7 3.2 3.2 3-3 4 4"/></>,
  tag: <><path d="M11.8 3.6H5A1.8 1.8 0 0 0 3.2 5.4v6.8l8.9 8.9a1.3 1.3 0 0 0 1.8 0l6.5-6.5a1.3 1.3 0 0 0 0-1.8Z"/><circle cx="7.6" cy="8" r="1.5"/></>,
  chart: <><path d="M4.2 3.8v15a1.8 1.8 0 0 0 1.8 1.8h14.2"/><path d="M8.6 16.8v-5.4M13 16.8V7.2M17.4 16.8v-7.8"/></>,
  shield: <><path d="M12 21s7.4-3.3 7.4-9.4V5.6L12 3 4.6 5.6v6C4.6 17.7 12 21 12 21Z"/><path d="m8.9 11.4 2.1 2.1 4-4.2"/></>,
  msg: <><path d="M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z"/><path d="M8 9h8M8 13h6"/></>,
  users: <><circle cx="9.2" cy="8.2" r="3.4"/><path d="M3.2 20c.7-3.1 3-4.8 6-4.8s5.3 1.7 6 4.8"/><path d="M15.8 5.2a3.4 3.4 0 0 1 0 6.2M17.2 15.6c1.9.6 3.2 2.1 3.6 4.4"/></>,
  heart: <><path d="M20.8 8.7c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></>,
  cloud: <><path d="M17.2 19.2a4.3 4.3 0 0 0 .5-8.6A5.8 5.8 0 0 0 6.4 11.8a3.9 3.9 0 0 0 .8 7.4Z"/><path d="M12 12.4v5.4M9.7 15.4 12 13.2l2.3 2.2"/></>,
};

function SidebarIcon({ name }: { name: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconPaths[name]}
    </svg>
  );
}

const overview: NavItem = { label: '工作概览', href: '/admin', icon: 'home' };

const navGroups: Array<{
  title: string;
  description: string;
  short: string;
  items: NavItem[];
}> = [
  {
    title: '内容创作',
    description: '',
    short: '✎',
    items: [
      { label: '文章管理', href: '/admin/articles', icon: 'file' },
      { label: '同步任务', href: '/admin/article-sync', icon: 'sync' },
      { label: 'AI 文章导入', href: '/admin/integrations', icon: 'spark' },
    ],
  },
  {
    title: '后台功能',
    description: '',
    short: '▦',
    items: [
      { label: '软件管理', href: '/admin/software', icon: 'grid' },
      { label: '媒体资源', href: null, icon: 'image' },
      { label: '分类标签', href: null, icon: 'tag' },
    ],
  },
  {
    title: '互动运营',
    description: '',
    short: '◈',
    items: [
      { label: '流量统计', href: '/admin/analytics', icon: 'chart' },
      { label: '安全监控', href: '/admin/security', icon: 'shield' },
      { label: '评论管理', href: '/admin/comments', icon: 'msg' },
      { label: '用户管理', href: null, icon: 'users' },
      { label: '赞赏设置', href: '/admin/support', icon: 'heart' },
      { label: '失效反馈', href: '/admin/link-feedback', icon: 'cloud' },
    ],
  },
];

function isActivePath(pathname: string, href: string) {
  return href === '/admin'
    ? pathname === '/admin'
    : pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminSidebar({ initialTheme }: { initialTheme: 'dark' | 'light' }) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<string[]>(navGroups.map(group => group.title));
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [sweepHref, setSweepHref] = useState<string | null>(null);
  const effectivePathname = pendingHref ?? pathname;
  const navTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    if (navTimer.current) window.clearTimeout(navTimer.current);
  }, []);

  // 侧边栏出现后空闲时预取所有功能页，点击时界面已备好，
  // 按压交互一完成就直接显示，不在旧页面停留等待。
  useEffect(() => {
    const hrefs = ['/admin', ...navGroups.flatMap(group => group.items.map(item => item.href).filter((href): href is string => Boolean(href)))];
    const prefetchAll = () => hrefs.forEach(href => router.prefetch(href));
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const idleId = idleWindow.requestIdleCallback(prefetchAll, { timeout: 2000 });
      return () => idleWindow.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(prefetchAll, 300);
    return () => window.clearTimeout(timer);
  }, [router]);

  // 先完成按钮按压交互（沉降+辉光约 200ms），再切换界面，
  // 避免秒切和多个加载界面；选中态只保留新项一个。
  function navigateAfterPress(event: React.MouseEvent, href: string) {
    if (href === pathname) { setMobileOpen(false); return; }
    event.preventDefault();
    router.prefetch(href);
    setPendingHref(href);
    setSweepHref(null);
    requestAnimationFrame(() => setSweepHref(href));
    window.setTimeout(() => setSweepHref(current => (current === href ? null : current)), 900);
    if (navTimer.current) window.clearTimeout(navTimer.current);
    navTimer.current = window.setTimeout(() => {
      setMobileOpen(false);
      router.push(href);
    }, 180);
  }

  useEffect(() => {
    const activeGroup = navGroups.find(group =>
      group.items.some(item => item.href && isActivePath(pathname, item.href))
    );
    if (activeGroup) {
      setExpandedGroups(current => current.includes(activeGroup.title)
        ? current
        : [...current, activeGroup.title]);
    }
    setMobileOpen(false);
    setPendingHref(null);
  }, [pathname]);

  useScrollLock(mobileOpen);

  async function signOutAdmin() {
    setLogoutBusy(true);
    setLogoutError('');
    try {
      const { error } = await createAdminClient().auth.signOut({ scope: 'local' });
      if (error) throw error;
      router.replace('/admin/login');
      router.refresh();
    } catch {
      setLogoutError('退出失败，请重试');
      setLogoutBusy(false);
    }
  }

  function toggleGroup(title: string) {
    setExpandedGroups(current => current.includes(title)
      ? current.filter(item => item !== title)
      : [...current, title]);
  }

  function renderNavigation(compact = false) {
    return (
      <nav aria-label="OwenFX Studio 工作空间导航" className="admin-sidebar-nav">
        <Link
          href="/admin"
          title={compact ? overview.label : undefined}
          onClick={event => navigateAfterPress(event, '/admin')}
          aria-current={isActivePath(effectivePathname, '/admin') ? 'page' : undefined}
          className={`admin-sidebar-link admin-interactive-control ${isActivePath(effectivePathname, '/admin') ? 'admin-sidebar-link-active' : ''} ${sweepHref === '/admin' ? 'admin-sidebar-link-sweep' : ''}`}
        >
          <span className="admin-sidebar-icon" aria-hidden="true"><SidebarIcon name={overview.icon} /></span>
          <span className="admin-sidebar-link-label">{overview.label}</span>
        </Link>

        {navGroups.map(group => {
          const expanded = expandedGroups.includes(group.title);
          const hasActiveItem = group.items.some(item => item.href && isActivePath(effectivePathname, item.href));

          return (
            <div className="admin-sidebar-group" key={group.title}>
              <button
                type="button"
                className={`admin-sidebar-group-toggle admin-interactive-control ${hasActiveItem ? 'admin-sidebar-group-active' : ''}`}
                onClick={() => toggleGroup(group.title)}
                aria-expanded={expanded}
                title={compact ? group.title : undefined}
              >
                <span className="admin-sidebar-group-short" aria-hidden="true">{group.short}</span>
                <span className="admin-sidebar-group-title">{group.title}</span>
                <span className="admin-sidebar-group-description">{group.description}</span>
                <span className="admin-sidebar-chevron" aria-hidden="true">{expanded ? '⌄' : '›'}</span>
              </button>

              {expanded && (
                <div className="admin-sidebar-group-items">
                  {group.items.map(item => item.href ? (
                    <Link
                      key={item.label}
                      href={item.href}
                      title={compact ? item.label : undefined}
                      onClick={event => { if (item.href) navigateAfterPress(event, item.href); }}
                      aria-current={isActivePath(effectivePathname, item.href) ? 'page' : undefined}
                      className={`admin-sidebar-link admin-interactive-control ${isActivePath(effectivePathname, item.href) ? 'admin-sidebar-link-active' : ''} ${sweepHref === item.href ? 'admin-sidebar-link-sweep' : ''}`}
                    >
                      <span className="admin-sidebar-icon" aria-hidden="true"><SidebarIcon name={item.icon} /></span>
                      <span className="admin-sidebar-link-label">{item.label}</span>
                    </Link>
                  ) : (
                    <span
                      key={item.label}
                      aria-disabled="true"
                      title={item.label + '（规划中）'}
                      className="admin-sidebar-link admin-sidebar-link-disabled"
                    >
                      <span className="admin-sidebar-icon" aria-hidden="true"><SidebarIcon name={item.icon} /></span>
                      <span className="admin-sidebar-link-label">{item.label}</span>
                      <span className="admin-sidebar-planned">规划中</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  function renderBrand() {
    return (
      <div className="admin-brand-header">
        <Link href="/admin" className="admin-brand text-xl font-bold tracking-tight md:text-2xl" style={{ color: 'var(--text-primary)' }}>
          <span className="admin-brand-owen">Owe</span><span className="admin-brand-n">n</span><span className="admin-brand-f">F</span><span className="admin-brand-x">X</span>{' '}
          <span className="admin-gradient-text admin-brand-studio">Studio</span>
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="admin-glass-nav fixed inset-x-0 top-0 z-50">
        <header className="h-14 flex items-center px-4 md:px-6">
          <div className="flex items-center gap-2">
          <button
            type="button"
            className="admin-nav-icon-btn lg:hidden"
            aria-label={mobileOpen ? '关闭管理菜单' : '打开管理菜单'}
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-navigation"
            onClick={() => setMobileOpen(value => !value)}
          >
            <svg className="admin-six-star-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3 20 17H4L12 3Z" />
              <path d="M12 21 4 7h16l-8 14Z" />
            </svg>
          </button>
          <AdminThemeToggle initialTheme={initialTheme} />
          <button
            type="button"
            className="admin-nav-icon-btn"
            aria-label="退出后台管理"
            title="退出后台管理"
            disabled={logoutBusy}
            onClick={() => void signOutAdmin()}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 17l5-5-5-5" />
              <path d="M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
          </button>
          </div>
          {logoutError && <span role="status" className="px-2 text-xs text-red-400">{logoutError}</span>}
          <Link href="/" className="admin-gradient-text ml-auto text-sm font-semibold tracking-wide">BLOG »</Link>
        </header>
      </div>

      <aside className={`admin-sidebar admin-sidebar-desktop hidden lg:flex ${collapsed ? 'admin-sidebar-collapsed' : ''}`}>
        <div className="admin-sidebar-brand-row">
          {renderBrand()}
          <button
            type="button"
            className="admin-sidebar-collapse"
            onClick={() => setCollapsed(value => !value)}
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>
        {renderNavigation(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="admin-sidebar-mobile-overlay lg:hidden">
          <button
            type="button"
            className="admin-sidebar-mobile-backdrop"
            onClick={() => setMobileOpen(false)}
            aria-label="关闭管理菜单"
          />
          <aside id="admin-mobile-navigation" className="admin-sidebar admin-sidebar-mobile-panel">
            <div className="admin-sidebar-brand-row">
              {renderBrand()}
              <button
                type="button"
                className="admin-sidebar-collapse"
                onClick={() => setMobileOpen(false)}
                aria-label="关闭菜单"
              >
                ×
              </button>
            </div>
            {renderNavigation()}
          </aside>
        </div>
      )}
    </>
  );
}
