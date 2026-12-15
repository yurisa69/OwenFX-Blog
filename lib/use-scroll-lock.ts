'use client';

import { useEffect } from 'react';

// 侧边栏/抽屉/弹窗打开时锁定下方页面滚动：html 与 body 一起锁，
// 否则 html 的 overflowY:scroll 会让下方页面仍可滑动并显示滚动条。
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      htmlOverflow: html.style.overflow,
      htmlOverflowY: html.style.overflowY,
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    html.style.overflow = 'hidden';
    html.style.overflowY = 'hidden';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    return () => {
      html.style.overflow = previous.htmlOverflow;
      html.style.overflowY = previous.htmlOverflowY;
      body.style.overflow = previous.bodyOverflow;
      body.style.overscrollBehavior = previous.bodyOverscroll;
    };
  }, [locked]);
}
