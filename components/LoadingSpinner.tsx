type LoadingSpinnerProps = {
  size?: number;
  className?: string;
  label?: string;
};

/**
 * 全站统一的圆形加载缓冲符。
 * 颜色继承 currentColor，主站与后台共用，不绑定任何一边的主题变量。
 */
export default function LoadingSpinner({ size = 20, className = '', label = '正在加载' }: LoadingSpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-block shrink-0 animate-spin rounded-full align-[-0.15em] ${className}`}
      style={{
        width: size,
        height: size,
        borderWidth: size >= 24 ? 3 : 2,
        borderStyle: 'solid',
        borderColor: 'currentColor',
        borderTopColor: 'transparent',
        opacity: 0.85,
      }}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}
