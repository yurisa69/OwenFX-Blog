'use client';

import { useEffect } from 'react';

// 点击哪个卡片/控件，哪个才触发七彩扫光，并完整播完一圈。
export default function AdminSweepClick() {
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = (event.target as HTMLElement).closest<HTMLElement>(
        '.admin-interactive-card, .admin-interactive-control',
      );
      if (!target) return;
      target.classList.remove('admin-sweep-run');
      void target.offsetWidth;
      target.classList.add('admin-sweep-run');
      window.setTimeout(() => target.classList.remove('admin-sweep-run'), 900);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);
  return null;
}
