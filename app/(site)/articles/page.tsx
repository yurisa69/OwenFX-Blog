import ArticleCard from '@/components/ArticleCard';
import { createClient } from '@/lib/supabase/server';
import { formatChineseDate } from '@/lib/date';

export const metadata = { title: '文章' };

type ArticlesPageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const { category: categorySlug } = await searchParams;
  const supabase = await createClient();

  const { data: selectedCategory } = categorySlug
    ? await supabase.from('categories').select('id,name,slug')
      .eq('kind', 'article').eq('active', true).eq('slug', categorySlug).maybeSingle()
    : { data: null };

  let articlesQuery = supabase.from('articles').select('id,title,slug,excerpt,cover_url,published_at,created_at')
    .eq('status', 'published').lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false }).limit(100);

  if (selectedCategory) articlesQuery = articlesQuery.eq('category_id', selectedCategory.id);

  const { data } = await articlesQuery;

  return (
    <main className="py-8">
      <h1 className="mb-2 text-2xl font-bold">{selectedCategory?.name || '文章'}</h1>
      <p className="mb-6 text-sm opacity-70">
        {selectedCategory ? '该分类下的文章。' : '软件介绍、使用教程与技术分享。'}
      </p>
      {!data?.length ? (
        <div className="owenfx-card p-6 text-sm opacity-70">暂无已发布的文章。</div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {data.map(article => (
            <ArticleCard key={article.id} article={{ id: article.id, slug: article.slug, title: article.title, coverUrl: article.cover_url, description: article.excerpt, dateLabel: formatChineseDate(article.published_at || article.created_at) }} />
          ))}
        </div>
      )}
    </main>
  );
}
