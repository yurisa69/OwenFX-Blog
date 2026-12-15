type LoadingSpinnerProps = {
  size?: number;
  className?: string;
  label?: string;
};

/**
 * 全站统一的圆形加载缓冲符（虚条分段圆环样式）。
 * 12 根短条明暗渐变、步进旋转，颜色继承 currentColor，
 * 主站与后台共用，不绑定任何一边的主题变量。
 */
export default function LoadingSpinner({ size = 20, className = '', label = '正在加载' }: LoadingSpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={`relative inline-block shrink-0 align-[-0.15em] ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        aria-hidden="true"
        className="animate-spin"
        style={{ animationDuration: '1.1s', animationTimingFunction: 'steps(12)' }}
      >
        {Array.from({ length: 12 }, (_, index) => (
          <rect
            key={index}
            x="18.4"
            y="3"
            width="3.2"
            height="9"
            rx="1.6"
            fill="currentColor"
            opacity={0.12 + (index / 11) * 0.88}
            transform={`rotate(${index * 30} 20 20)`}
          />
        ))}
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
