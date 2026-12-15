'use client';

import ArticleCard from '@/components/ArticleCard';

type HomeArticle = { id: string; title: string; category: string; description: string; coverUrl: string | null; createdAt: string };
interface HomeSectionProps { articles: HomeArticle[]; }

export default function HomeSections({ articles }: HomeSectionProps) {
  return <>
    <section className="pb-14">
      <div className="mb-5"><h2 className="flex items-center gap-2 text-lg font-semibold md:text-xl">最新文章<span className="h-3 w-3 rounded-full" style={{ background: '#28c840' }} /></h2></div>
      {articles.length ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{articles.map((article, index) => <ArticleCard key={article.id} article={{ id: article.id, title: article.title, coverUrl: article.coverUrl, category: article.category, description: article.description, dateLabel: article.createdAt }} className="animate-fade-in" style={{ animationDelay: index * 80 + 'ms' }} />)}</div> : <div className="owenfx-card p-5 text-sm opacity-60">暂无已发布文章。</div>}
    </section>

  </>;
}
