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
    <article className={'owenfx-card flex min-w-0 flex-col overflow-hidden ' + className} style={style}>
      <Link href={'/articles/' + article.id} className="group flex min-w-0 flex-1 flex-col">
        {article.coverUrl && (
          <span className="block aspect-video w-full shrink-0 overflow-hidden">
            <img src={article.coverUrl} alt={article.title + ' 封面'} width={1280} height={720} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col p-5">
          {article.category && (
            <span className="mb-3 inline-block self-start rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>{article.category}</span>
          )}
          <span className="mb-2 line-clamp-2 font-semibold">{article.title}</span>
          {article.description && (
            <span className="mb-3 line-clamp-2 text-sm" style={{ color: 'var(--text-secondary)' }}>{article.description}</span>
          )}
          {article.dateLabel && (
            <span className="mt-auto inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-tertiary)' }}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>
              {article.dateLabel}
            </span>
          )}
        </span>
      </Link>
      {footer}
    </article>
  );
}
