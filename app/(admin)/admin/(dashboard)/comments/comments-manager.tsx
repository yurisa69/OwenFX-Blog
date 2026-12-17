'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatChineseDateTime } from '@/lib/date';
import LoadingSpinner from '@/components/LoadingSpinner';
import RefreshButton from '@/components/RefreshButton';
import AdminPagination from '@/components/admin/AdminPagination';

type CommentStatus = 'pending' | 'approved' | 'rejected' | 'spam' | 'deleted';
type CommentRow = {
  id: string;
  article_id: string;
  author_id: string;
  body: string;
  status: CommentStatus;
  created_at: string;
  moderation_source?: string | null;
  moderation_reason?: string | null;
  moderation_previous_status?: string | null;
  deleted_at?: string | null;
  author?: { display_name?: string | null; avatar_url?: string | null } | null;
  article?: { title?: string | null; slug?: string | null } | null;
};

const tabs = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已拒绝' },
  { value: 'spam', label: '垃圾评论' },
  { value: 'deleted', label: '已删除' },
] as const;

const statusLabels: Record<CommentStatus, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已拒绝',
  spam: '垃圾评论',
  deleted: '已删除',
};

export default function CommentsManager() {
  const [rows, setRows] = useState<CommentRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [serverCounts, setServerCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<(typeof tabs)[number]['value']>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (nextPage = 1, nextFilter: (typeof tabs)[number]['value'] = 'all'): Promise<void> => {
    setLoading(true);
    setError('');
    try {
      let currentPage = nextPage;
      while (true) {
        const params = new URLSearchParams({ page: String(currentPage) });
        if (nextFilter !== 'all') params.set('status', nextFilter);
        const response = await fetch(`/api/admin/comments?${params}`, { cache: 'no-store' });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || '评论列表读取失败');
        const nextTotal = body.total ?? 0;
        // 操作后当前页可能变空（例如处理完本页最后一条），自动退回上一页。
        if (!(body.comments || []).length && nextTotal > 0 && currentPage > 1) { currentPage -= 1; continue; }
        setRows(body.comments || []);
        setTotal(nextTotal);
        setServerCounts(body.counts || {});
        setPage(currentPage);
        break;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '评论列表读取失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    all: serverCounts.all ?? 0,
    pending: serverCounts.pending ?? 0,
    approved: serverCounts.approved ?? 0,
    rejected: serverCounts.rejected ?? 0,
    spam: serverCounts.spam ?? 0,
    deleted: serverCounts.deleted ?? 0,
  }), [serverCounts]);

  const visibleRows = rows;

  async function runAction(row: CommentRow, action: string) {
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: row.id, action }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || '评论操作失败');
      setNotice(action === 'spam' ? '已移入垃圾评论。'
        : action === 'delete' ? '评论已移入已删除。'
        : '评论已恢复。');
      await load(page, filter);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '评论操作失败');
    } finally {
      setBusyId('');
    }
  }

  async function updateStatus(row: CommentRow, status: 'pending' | 'approved' | 'rejected') {
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: row.id, status }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || '评论状态更新失败');
      setNotice(status === 'approved' ? '评论已通过并公开显示。'
        : status === 'rejected' ? '评论已拒绝，不会公开显示。'
        : '评论已退回待审核。');
      await load(page, filter);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '评论状态更新失败');
    } finally {
      setBusyId('');
    }
  }

  async function permanentlyDelete(row: CommentRow) {
    if (!window.confirm('永久删除这条评论？此操作不可恢复。')) return;
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/comments?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || '评论永久删除失败');
      setNotice('评论已永久删除。');
      await load(page, filter);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '评论永久删除失败');
    } finally {
      setBusyId('');
    }
  }

  return <section className="admin-panel space-y-4">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap gap-2" role="tablist" aria-label="评论状态">
        {tabs.map(tab => <button key={tab.value} type="button" role="tab" aria-selected={filter === tab.value}
          onClick={() => { setFilter(tab.value); void load(1, tab.value); }}
          className="admin-interactive-control rounded-lg border px-3 py-2 text-sm transition"
          style={{ borderColor: filter === tab.value ? 'transparent' : 'var(--border-color)', background: filter === tab.value ? 'var(--accent-bg)' : 'transparent', color: filter === tab.value ? 'var(--accent)' : 'var(--text-secondary)' }}>
          {tab.label}<span className="ml-2 text-xs opacity-70">{counts[tab.value]}</span>
        </button>)}
      </div>
      <RefreshButton onClick={() => void load(page, filter)} loading={loading} label="刷新评论" />
    </div>

    {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
    {notice && <p role="status" className="text-sm" style={{ color: 'var(--accent)' }}>{notice}</p>}

    {loading ? <p className="flex items-center justify-center gap-2 py-8 text-center text-sm opacity-60"><LoadingSpinner size={18} />正在读取评论…</p>
      : visibleRows.length === 0 ? <p className="py-10 text-center text-sm opacity-60">{filter === 'pending' ? '目前没有待审核评论。' : '此分类暂无评论。'}</p>
      : <div className="space-y-3">
        {visibleRows.map(row => {
          const name = row.author?.display_name || '用户';
          const busy = busyId === row.id;
          return <article key={row.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {row.author?.avatar_url ? <img loading="lazy" decoding="async" src={row.author.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" /> : <div className="flex h-9 w-9 items-center justify-center rounded-full text-sm" style={{ background: 'var(--bg-tertiary)' }}>{name.slice(0, 1).toUpperCase()}</div>}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{name}</p>
                  <p className="mt-0.5 text-xs opacity-60">{formatChineseDateTime(row.created_at)}</p>
                </div>
              </div>
              <span className="rounded-full px-2.5 py-1 text-xs" style={{ background: row.status === 'pending' || row.status === 'spam' ? 'var(--accent-bg)' : 'var(--bg-tertiary)', color: row.status === 'pending' || row.status === 'spam' ? 'var(--accent)' : 'var(--text-secondary)' }}>
                {statusLabels[row.status]}
              </span>
            </div>
            <p className="my-3 whitespace-pre-wrap break-words text-sm leading-6" style={{ color: 'var(--text-secondary)' }}>{row.body}</p>
            {row.moderation_reason && <p className="mb-3 text-xs opacity-65">拦截原因：{row.moderation_reason}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
              <p className="min-w-0 truncate text-xs opacity-60">文章：{row.article?.title || '文章已不可用'}</p>
              <div className="flex flex-wrap gap-2">
                {row.status === 'spam' || row.status === 'deleted' ? (
                  <>
                    <button type="button" disabled={busy} className="owenfx-btn owenfx-btn-primary !px-3 !py-1.5 text-xs" onClick={() => void runAction(row, 'restore')}>{busy ? <><LoadingSpinner size={14} className="mr-1.5" />处理中…</> : '恢复'}</button>
                    <button type="button" disabled={busy} className="admin-nav-link !px-3 !py-1.5 text-xs" onClick={() => void permanentlyDelete(row)}>永久删除</button>
                  </>
                ) : (
                  <>
                    <button type="button" disabled={busy} className="admin-nav-link !px-3 !py-1.5 text-xs" onClick={() => void runAction(row, 'delete')}>删除</button>
                    {row.status !== 'rejected' && <button type="button" disabled={busy} className="admin-nav-link !px-3 !py-1.5 text-xs" onClick={() => void updateStatus(row, 'rejected')}>拒绝</button>}
                    <button type="button" disabled={busy} className="admin-nav-link !px-3 !py-1.5 text-xs" onClick={() => void runAction(row, 'spam')}>标记垃圾</button>
                    {row.status !== 'approved' && <button type="button" disabled={busy} className="owenfx-btn owenfx-btn-primary !px-3 !py-1.5 text-xs" onClick={() => void updateStatus(row, 'approved')}>{busy ? <><LoadingSpinner size={14} className="mr-1.5" />处理中…</> : '通过'}</button>}
                    {row.status !== 'pending' && <button type="button" disabled={busy} className="admin-nav-link !px-3 !py-1.5 text-xs" onClick={() => void updateStatus(row, 'pending')}>审核评论</button>}
                  </>
                )}
              </div>
            </div>
          </article>;
        })}
      </div>}
    <AdminPagination label="评论列表分页" page={page} total={total} disabled={loading}
      onPageChange={next => void load(next, filter)} />
  </section>;
}
