'use client';

import { useId } from 'react';

type RefreshButtonProps = {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
};

/**
 * 全站统一的刷新按钮：圆形按钮 + 七彩流光循环圆环箭头，
 * 渐变持续流动，刷新时箭头旋转。放在卡片右上方使用。
 */
export default function RefreshButton({ onClick, loading = false, label = '刷新', className = '' }: RefreshButtonProps) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{ borderColor: 'var(--border-color, rgba(148,163,184,0.35))' }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={loading ? 'animate-spin' : undefined}
        style={loading ? { animationDuration: '0.9s' } : undefined}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="18%" stopColor="#fb923c" />
            <stop offset="36%" stopColor="#facc15" />
            <stop offset="54%" stopColor="#4ade80" />
            <stop offset="72%" stopColor="#38bdf8" />
            <stop offset="88%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#e879f9" />
            <animateTransform
              attributeName="gradientTransform"
              type="rotate"
              from="0 0.5 0.5"
              to="360 0.5 0.5"
              dur="3s"
              repeatCount="indefinite"
            />
          </linearGradient>
        </defs>
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  );
}
