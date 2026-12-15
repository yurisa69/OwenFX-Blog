type LoadingSpinnerProps = {
  size?: number;
  className?: string;
  label?: string;
};

/**
 * 全站统一的圆形加载缓冲符（脉冲扩散样式）。
 * 颜色继承 currentColor，主站与后台共用，不绑定任何一边的主题变量。
 */
export default function LoadingSpinner({ size = 20, className = '', label = '正在加载' }: LoadingSpinnerProps) {
  const dotSize = Math.max(4, Math.round(size * 0.22));
  return (
    <span
      role="status"
      aria-label={label}
      className={`relative inline-block shrink-0 align-[-0.15em] ${className}`}
      style={{ width: size, height: size }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 animate-ping rounded-full border-2 border-current opacity-70"
        style={{ animationDuration: '1.4s' }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 animate-ping rounded-full border-2 border-current opacity-70"
        style={{ animationDuration: '1.4s', animationDelay: '0.7s' }}
      />
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
        style={{ width: dotSize, height: dotSize }}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
