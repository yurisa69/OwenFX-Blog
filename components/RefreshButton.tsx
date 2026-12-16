'use client';

import { useEffect, useRef, useState } from 'react';

type RefreshButtonProps = {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
};

// 七色过渡与主站文章摘要卡的彩虹线一致。
const RAINBOW = 'conic-gradient(from 0deg,#ff5f6d,#ffc371,#f9f871,#63e6be,#22d3ee,#4dabf7,#9775fa,#ff5f6d)';
const RING_MASK = 'radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px),#000 calc(100% - 0.5px),transparent 100%)';
const PULSE_MASK = 'radial-gradient(farthest-side,transparent calc(100% - 1.5px),#000 calc(100% - 0.5px))';

/**
 * 全站统一的刷新按钮：圆形按钮 + 七彩流光循环圆环（无箭头），
 * 点击时呼吸脉冲扩散，刷新时圆环加速旋转。放在卡片右上方使用。
 */
export default function RefreshButton({ onClick, loading = false, label = '刷新', className = '' }: RefreshButtonProps) {
  const [pulseKey, setPulseKey] = useState(0);
  const pulseTimeout = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    if (pulseTimeout.current) window.clearTimeout(pulseTimeout.current);
  }, []);

  function handleClick() {
    setPulseKey(key => key + 1);
    if (pulseTimeout.current) window.clearTimeout(pulseTimeout.current);
    pulseTimeout.current = window.setTimeout(() => setPulseKey(0), 1000);
    onClick();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-label={label}
      title={label}
      className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{ borderColor: 'var(--border-color, rgba(148,163,184,0.35))' }}
    >
      {pulseKey > 0 && (
        <span key={pulseKey} aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            className="absolute inset-0 animate-ping rounded-full"
            style={{ animationDuration: '1.1s', background: RAINBOW, WebkitMask: PULSE_MASK, mask: PULSE_MASK }}
          />
          <span
            className="absolute inset-0 animate-ping rounded-full"
            style={{
              animationDuration: '1.1s',
              animationDelay: '0.25s',
              background: 'conic-gradient(from 180deg,#63e6be,#22d3ee,#4dabf7,#9775fa,#ff5f6d,#ffc371,#f9f871,#63e6be)',
              WebkitMask: PULSE_MASK,
              mask: PULSE_MASK,
            }}
          />
        </span>
      )}
      <span
        aria-hidden="true"
        className="block h-[18px] w-[18px] animate-spin rounded-full"
        style={{
          background: RAINBOW,
          WebkitMask: RING_MASK,
          mask: RING_MASK,
          animationDuration: loading ? '0.9s' : '6s',
        }}
      />
    </button>
  );
}
