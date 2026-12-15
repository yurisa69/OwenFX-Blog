type RefreshButtonProps = {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
};

/**
 * 全站统一的刷新按钮：圆形按钮 + 经典刷新箭头，刷新时箭头旋转。
 * 颜色继承 currentColor，主站与后台共用，不绑定任何一边的主题变量。
 * 放在卡片右上方使用。
 */
export default function RefreshButton({ onClick, loading = false, label = '刷新', className = '' }: RefreshButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{ borderColor: 'var(--border-color, rgba(148,163,184,0.35))', color: 'var(--accent, #818cf8)' }}
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={loading ? 'animate-spin' : undefined}
        style={loading ? { animationDuration: '0.9s' } : undefined}
      >
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  );
}
