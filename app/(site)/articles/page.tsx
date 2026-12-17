import ArticleCard from '@/components/ArticleCard';
import Pagination, { clampPage, parsePageParam } from '@/components/Pagination';
import { createClient } from '@/lib/supabase/server';
import { formatChineseDate } from '@/lib/date';

export const metadata = { title: '文章' };

const PAGE_SIZE = 20;

type ArticlesPageProps = {
  searchParams: Promise<{ category?: string; page?: string; month?: string }>;
};

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const { category: categorySlug, page: pageParam, month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : null;
  const monthStart = month ? `${month}-01T00:00:00.000Z` : null;
  const monthEnd = month ? new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString() : null;
  const supabase = await createClient();

  const { data: selectedCategory } = categorySlug
    ? await supabase.from('categories').select('id,name,slug')
      .eq('kind', 'article').eq('active', true).eq('slug', categorySlug).maybeSingle()
    : { data: null };

  const publishedBefore = new Date().toISOString();

  let countQuery = supabase.from('articles').select('id', { count: 'exact', head: true })
    .eq('status', 'published').lte('published_at', publishedBefore);
  if (selectedCategory) countQuery = countQuery.eq('category_id', selectedCategory.id);
  if (monthStart && monthEnd) countQuery = countQuery.gte('published_at', monthStart).lt('published_at', monthEnd);

  const { count } = await countQuery;
  const total = count ?? 0;
  const { page, pageCount } = clampPage(parsePageParam(pageParam), total, PAGE_SIZE);

  let articlesQuery = supabase.from('articles').select('id,title,slug,excerpt,cover_url,published_at,created_at')
    .eq('status', 'published').lte('published_at', publishedBefore)
    .order('published_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (selectedCategory) articlesQuery = articlesQuery.eq('category_id', selectedCategory.id);
  if (monthStart && monthEnd) articlesQuery = articlesQuery.gte('published_at', monthStart).lt('published_at', monthEnd);

  const { data } = await articlesQuery;

  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (categorySlug) params.set('category', categorySlug);
    if (month) params.set('month', month);
    if (targetPage > 1) params.set('page', String(targetPage));
    const query = params.toString();
    return query ? `/articles?${query}` : '/articles';
  };

  return (
    <main className="py-8">
      <h1 className="mb-2 text-2xl font-bold">{selectedCategory?.name || (month ? `${month.replace('-', ' 年 ')} 月归档` : '文章')}</h1>
      <p className="mb-6 text-sm opacity-70">
        {selectedCategory ? '该分类下的文章。' : month ? '该月发布的文章。' : '软件介绍、使用教程与技术分享。'}
      </p>
      {!data?.length ? (
        <div className="owenfx-card p-6 text-sm opacity-70">暂无已发布的文章。</div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {data.map(article => (
              <ArticleCard key={article.id} article={{ id: article.id, slug: article.slug, title: article.title, coverUrl: article.cover_url, description: article.excerpt, dateLabel: formatChineseDate(article.published_at || article.created_at) }} />
            ))}
          </div>
          <Pagination
            className="mt-6"
            label="文章列表分页"
            page={page}
            pageCount={pageCount}
            total={total}
            unit="篇"
            prevHref={pageHref(page - 1)}
            nextHref={pageHref(page + 1)}
          />
        </>
      )}
    </main>
  );
}
