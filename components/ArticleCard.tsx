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
    <article className={'owenfx-card flex h-full min-w-0 flex-col overflow-hidden rounded-3xl p-1.5 ' + className} style={style}>
      <Link href={'/articles/' + article.id} className="group flex h-full min-w-0 flex-1 flex-col">
        <span className="block aspect-video w-full shrink-0 overflow-hidden rounded-2xl bg-[var(--bg-secondary)]">
          {article.coverUrl ? (
            <img src={article.coverUrl} alt={article.title + ' 封面'} width={1920} height={1080} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-xs" style={{ color: 'var(--text-tertiary)' }}>暂无封面</span>
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col px-3 pb-2 pt-2">
          <span className="mb-2 line-clamp-2 min-h-[2.75rem] leading-[1.375rem] font-semibold">{article.title}</span>
          <span className="mt-auto inline-flex min-h-5 items-center gap-1.5 text-xs" style={{ color: 'var(--text-tertiary)' }}>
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
