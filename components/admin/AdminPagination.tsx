'use client';

import { ADMIN_PAGE_SIZE } from '@/lib/admin-pagination';

type Props = {
  page: number;
  total: number;
  disabled?: boolean;
  label: string;
  onPageChange: (page: number) => void;
};

// 后台列表统一分页条：上一页 / 第 x/y 页 · 共 X 条 / 下一页。
// 样式沿用后台现有 admin-nav-link 与主题变量，深浅主题一致。
export default function AdminPagination({ page, total, disabled = false, label, onPageChange }: Props) {
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-3 pt-3">
      <button type="button" className="admin-nav-link disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disabled || current <= 1} onClick={() => onPageChange(current - 1)}>
        上一页
      </button>
      <span className="text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
        第 {current}/{pageCount} 页 · 共 {total} 条
      </span>
      <button type="button" className="admin-nav-link disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disabled || current >= pageCount} onClick={() => onPageChange(current + 1)}>
        下一页
      </button>
    </nav>
  );
}
