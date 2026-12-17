import Link from 'next/link';

/**
 * 主站与后台共用的分页控件。
 * 只使用两边主题都有的 CSS 变量：--border-color / --text-secondary / --accent，
 * 按钮样式参考收藏页 BookmarksList 的上一页/下一页。
 * 服务端分页传 prevHref/nextHref（链接），客户端分页传 onPrev/onNext（按钮）。
 */

export function parsePageParam(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function clampPage(page: number, total: number, pageSize: number): { page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(Math.max(1, page), pageCount), pageCount };
}

type PaginationProps = {
  /** 当前页，1 起 */
  page: number;
  pageCount: number;
  total: number;
  /** 总数单位，如「篇」「个」 */
  unit?: string;
  /** 无障碍标签，如「文章列表分页」 */
  label: string;
  prevHref?: string | null;
  nextHref?: string | null;
  onPrev?: () => void;
  onNext?: () => void;
  className?: string;
};

const controlClassName =
  'rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm text-[var(--text-secondary)] transition hover:border-[var(--accent)]';
const disabledClassName = `${controlClassName} cursor-not-allowed opacity-40 hover:border-[var(--border-color)]`;

export default function Pagination({
  page,
  pageCount,
  total,
  unit = '篇',
  label,
  prevHref,
  nextHref,
  onPrev,
  onNext,
  className = '',
}: PaginationProps) {
  if (total <= 0) return null;

  const renderControl = (text: string, href: string | null | undefined, onClick: (() => void) | undefined, enabled: boolean) => {
    if (!enabled) {
      return (
        <span aria-disabled="true" className={disabledClassName}>
          {text}
        </span>
      );
    }
    if (href) {
      return (
        <Link href={href} className={controlClassName}>
          {text}
        </Link>
      );
    }
    return (
      <button type="button" onClick={onClick} className={`${controlClassName} cursor-pointer`}>
        {text}
      </button>
    );
  };

  return (
    <nav aria-label={label} className={`flex flex-wrap items-center justify-center gap-3 pt-2 ${className}`}>
      {renderControl('上一页', prevHref, onPrev, page > 1)}
      <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
        共 {total} {unit} · 第 {page} / {pageCount} 页
      </span>
      {renderControl('下一页', nextHref, onNext, page < pageCount)}
    </nav>
  );
}
