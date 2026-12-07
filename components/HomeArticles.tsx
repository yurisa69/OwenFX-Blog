import HomeSections from '@/components/HomeSections';
import { formatChineseDate } from '@/lib/date';
import { createClient } from '@/lib/supabase/server';

export default async function HomeArticles() {
  const supabase = await createClient();
  const { data: articleRows } = await supabase.from('articles')
    .select('id,title,excerpt,published_at,created_at,categories(name)')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false }).limit(8);

  const articles = (articleRows || []).map((article: any) => ({
    id: article.id,
    title: article.title,
    category: article.categories?.name || '文章',
    description: article.excerpt || '',
    createdAt: formatChineseDate(article.published_at || article.created_at),
  }));

  return <HomeSections articles={articles} />;
}
