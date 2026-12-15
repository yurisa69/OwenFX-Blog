'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createAdminClient } from '@/lib/supabase/admin-client';
import AdminThemeToggle from './AdminThemeToggle';
import { useScrollLock } from '@/lib/use-scroll-lock';

type NavItem = {
  label: string;
  href: string | null;
  icon: string;
};

const overview: NavItem = { label: '工作概览', href: '/admin', icon: '⌂' };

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
      { label: '文章管理', href: '/admin/articles', icon: '▤' },
      { label: '同步任务', href: '/admin/article-sync', icon: '↻' },
      { label: 'AI 文章导入', href: '/admin/integrations', icon: '✧' },
    ],
  },
  {
    title: '后台功能',
    description: '',
    short: '▦',
    items: [
      { label: '软件管理', href: '/admin/software', icon: '▦' },
      { label: '媒体资源', href: null, icon: '▧' },
      { label: '分类标签', href: null, icon: '◇' },
    ],
  },
  {
    title: '互动运营',
    description: '',
    short: '◈',
    items: [
      { label: '流量统计', href: '/admin/analytics', icon: '▥' },
      { label: '安全监控', href: '/admin/security', icon: '◈' },
      { label: '评论管理', href: '/admin/comments', icon: '◌' },
      { label: '用户管理', href: null, icon: '♙' },
      { label: '赞赏设置', href: '/admin/support', icon: '⚙' },
      { label: '失效反馈', href: '/admin/link-feedback', icon: '☁' },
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
          <span className="admin-sidebar-icon" aria-hidden="true">{overview.icon}</span>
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
                      <span className="admin-sidebar-icon" aria-hidden="true">{item.icon}</span>
                      <span className="admin-sidebar-link-label">{item.label}</span>
                    </Link>
                  ) : (
                    <span
                      key={item.label}
                      aria-disabled="true"
                      title={item.label + '（规划中）'}
                      className="admin-sidebar-link admin-sidebar-link-disabled"
                    >
                      <span className="admin-sidebar-icon" aria-hidden="true">{item.icon}</span>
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

      {mobileOpen && typeof document !== 'undefined' && document.getElementById('admin-root') && createPortal(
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
        </div>,
        document.getElementById('admin-root')!,
      )}
    </>
  );
}
