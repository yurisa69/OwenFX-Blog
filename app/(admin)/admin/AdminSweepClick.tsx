'use client';

import { useEffect } from 'react';

// 点击哪个卡片/控件，哪个才显示七彩扫光循环，其他恢复普通样式。
export default function AdminSweepClick() {
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = (event.target as HTMLElement).closest<HTMLElement>(
        '.admin-interactive-card, .admin-interactive-control',
      );
      if (!target) return;
      target.parentElement?.querySelectorAll('.admin-sweep-loop').forEach(el => {
        if (el !== target) el.classList.remove('admin-sweep-loop');
      });
      target.classList.add('admin-sweep-loop');
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);
  return null;
}
