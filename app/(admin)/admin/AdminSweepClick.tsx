'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// 点击哪个卡片/控件，哪个才显示七彩扫光循环，其他恢复普通样式。
export default function AdminSweepClick() {
  const pathname = usePathname();

  // 路由变化后清掉点击残留的循环类，选中态只由当前页面状态决定，
  // 避免旧卡片和新卡片同时七色循环。
  useEffect(() => {
    document.querySelectorAll('.admin-sweep-loop').forEach(el => el.classList.remove('admin-sweep-loop'));
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = (event.target as HTMLElement).closest<HTMLElement>(
        '.admin-interactive-card, .admin-interactive-control',
      );
      // 侧边栏选中态由路由决定，不参与点击循环，避免两个同时选中。
      if (!target || target.closest('.admin-sidebar-nav')) return;
      document.querySelectorAll('.admin-sweep-loop').forEach(el => {
        if (el !== target) el.classList.remove('admin-sweep-loop');
      });
      // 带选中状态属性的卡片/按钮由 React 状态控制循环，不再叠加点击类。
      if (target.hasAttribute('aria-pressed') || target.hasAttribute('aria-selected') || target.hasAttribute('aria-current')) return;
      target.classList.add('admin-sweep-loop');
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);
  return null;
}
