import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

export type ArticleCardData = {
  id: string;
  title: string;
  coverUrl?: string | null;
  category?: string | null;
  description?: string | null;
  dateLabel?: string | null;
};

export default function ArticleCard({
  article,
  className = '',
  style,
  footer,
}: {
  article: ArticleCardData;
  className?: string;
  style?: CSSProperties;
  footer?: ReactNode;
}) {
  return (
    <article className={'owenfx-card article-card flex h-full min-w-0 flex-col overflow-hidden ' + className} style={style}>
      <Link href={'/articles/' + article.id} className="group flex h-full min-w-0 flex-1 flex-col">
        <span className="article-card-cover relative block aspect-video w-full shrink-0 overflow-hidden bg-[var(--bg-secondary)]">
          {article.category ? <span className="article-card-chip">{article.category}</span> : null}
          {article.coverUrl ? (
            <img src={article.coverUrl} alt={article.title + ' 封面'} width={1920} height={1080} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          ) : (
            <span className="article-card-empty flex h-full w-full flex-col items-center justify-center gap-3 text-xs" style={{ color: 'var(--text-tertiary)' }}><span aria-hidden="true" className="block h-5 w-5 animate-spin rounded-full" style={{ background: 'conic-gradient(from 0deg,#ff5f6d,#ffc371,#f9f871,#63e6be,#22d3ee,#4dabf7,#9775fa,#ff5f6d)', WebkitMask: 'radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px))', mask: 'radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px))', animationDuration: '6s' }} />暂无封面</span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col p-5">
          <span className="mb-3 line-clamp-2 min-h-[3.5rem] font-semibold leading-snug" style={{ fontWeight: 650 }}>{article.title}</span>
          <span className="mt-auto inline-flex min-h-5 items-center gap-1.5 border-t pt-3 text-xs" style={{ color: 'var(--text-tertiary)' }}>
            {article.dateLabel ? (
              <>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>
                {article.dateLabel}
              </>
            ) : null}
          </span>
        </span>
      </Link>
      {footer}
    </article>
  );
}
