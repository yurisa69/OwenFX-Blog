'use client';

import Link from 'next/link';
import ArticleCard from '@/components/ArticleCard';

type HomeArticle = { id: string; slug?: string | null; title: string; category: string; description: string; coverUrl: string | null; createdAt: string };
interface HomeSectionProps { articles: HomeArticle[]; }

export default function HomeSections({ articles }: HomeSectionProps) {
  return <>
    <section className="pb-14">
      <div className="mb-5"><h2 className="flex items-center gap-0 text-lg font-semibold md:text-xl">最新文章<Link href="/articles" aria-label="查看全部文章" title="查看全部文章" className="inline-flex h-7 w-7 items-center justify-center rounded-full"><span aria-hidden="true" className="block h-4 w-4 animate-spin rounded-full" style={{ background: 'conic-gradient(from 0deg,#ff5f6d,#ffc371,#f9f871,#63e6be,#22d3ee,#4dabf7,#9775fa,#ff5f6d)', WebkitMask: 'radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px),#000 calc(100% - 0.5px),transparent 100%)', mask: 'radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px),#000 calc(100% - 0.5px),transparent 100%)', animationDuration: '6s' }} /></Link></h2></div>
      {articles.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{articles.map((article, index) => <ArticleCard key={article.id} article={{ id: article.id, slug: article.slug, title: article.title, coverUrl: article.coverUrl, dateLabel: article.createdAt }} className="animate-fade-in" style={{ animationDelay: index * 80 + 'ms' }} />)}</div> : <div className="owenfx-card p-5 text-sm opacity-60">暂无已发布文章。</div>}
    </section>

  </>;
}
