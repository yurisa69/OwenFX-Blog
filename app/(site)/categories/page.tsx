import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

export const metadata = { title: '分类' };

function byTextLength(a: string, b: string) {
  return Array.from(a).length - Array.from(b).length || a.localeCompare(b, 'zh-CN');
}

export default async function CategoriesPage() {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const [{ data: categories }, { data: software }, { data: articles }, { data: tags }, { data: articleTags }, { data: softwareTags }] = await Promise.all([
    supabase.from('categories').select('id,name,slug,kind,sort_order')
      .eq('active', true)
      .in('kind', ['software', 'article'])
      .order('sort_order', { ascending: true }).order('name', { ascending: true }),
    supabase.from('software').select('id,category_id').eq('status', 'published')
      .or('published_at.is.null,published_at.lte.' + now),
    supabase.from('articles').select('id,category_id,published_at').eq('status', 'published')
      .lte('published_at', now),
    supabase.from('tags').select('id,name,slug').eq('active', true),
    supabase.from('article_tags').select('article_id,tag_id'),
    supabase.from('software_tags').select('software_id,tag_id'),
  ]);

  const softwareCounts = new Map<string, number>();
  for (const item of software || []) {
    if (item.category_id) softwareCounts.set(item.category_id, (softwareCounts.get(item.category_id) || 0) + 1);
  }
  const articleCounts = new Map<string, number>();
  for (const item of articles || []) {
    if (item.category_id) articleCounts.set(item.category_id, (articleCounts.get(item.category_id) || 0) + 1);
  }
  const softwareCategories = (categories || [])
    .filter(category => category.kind === 'software')
    .map(category => ({ ...category, count: softwareCounts.get(category.id) || 0 }))
    .sort((a, b) => byTextLength(a.name, b.name));
  const articleCategories = (categories || [])
    .filter(category => category.kind === 'article')
    .map(category => ({ ...category, count: articleCounts.get(category.id) || 0 }))
    .sort((a, b) => byTextLength(a.name, b.name));

  const publishedArticleIds = new Set((articles || []).map(item => item.id));
  const publishedSoftwareIds = new Set((software || []).map(item => item.id));
  const tagArticleCounts = new Map<string, number>();
  for (const row of articleTags || []) {
    if (publishedArticleIds.has(row.article_id)) tagArticleCounts.set(row.tag_id, (tagArticleCounts.get(row.tag_id) || 0) + 1);
  }
  const tagSoftwareCounts = new Map<string, number>();
  for (const row of softwareTags || []) {
    if (publishedSoftwareIds.has(row.software_id)) tagSoftwareCounts.set(row.tag_id, (tagSoftwareCounts.get(row.tag_id) || 0) + 1);
  }
  const tagList = (tags || [])
    .map(tag => ({
      ...tag,
      articleCount: tagArticleCounts.get(tag.id) || 0,
      softwareCount: tagSoftwareCounts.get(tag.id) || 0,
    }))
    .filter(tag => tag.articleCount + tag.softwareCount > 0)
    .sort((a, b) => byTextLength(a.name, b.name));

  const archiveCounts = new Map<string, number>();
  for (const item of articles || []) {
    if (!item.published_at) continue;
    const month = item.published_at.slice(0, 7);
    archiveCounts.set(month, (archiveCounts.get(month) || 0) + 1);
  }
  const archives = [...archiveCounts.entries()]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const sectionHead = (title: string, note: string) => (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <span className="text-xs opacity-60">{note}</span>
    </div>
  );

  return (
    <div className="animate-fade-in py-8">
      <h1 className="mb-8 text-2xl font-bold">分类</h1>

      <section className="mb-10">
        {sectionHead('标签', `${tagList.length} 个标签`)}
        <div className="flex flex-wrap gap-2">
          {tagList.map(tag => (
            <Link
              key={tag.id}
              href={tag.softwareCount > 0 ? `/software?tag=${encodeURIComponent(tag.slug)}` : `/search?q=${encodeURIComponent(tag.name)}`}
              className="owenfx-card px-4 py-2 text-sm"
            >
              {tag.name}
              <span className="ml-2 text-xs" style={{ color: 'var(--text-tertiary)' }}>
                {tag.softwareCount > 0 ? `${tag.softwareCount} 个软件` : `${tag.articleCount} 篇文章`}
              </span>
            </Link>
          ))}
          {tagList.length === 0 && <p className="py-6 text-center text-sm opacity-70">暂无标签。</p>}
        </div>
      </section>

      <section className="mb-10">
        {sectionHead('归档', `${archives.length} 个月`)}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {archives.map(archive => (
            <Link
              key={archive.month}
              href={`/articles?month=${archive.month}`}
              className="owenfx-card p-6 text-center"
            >
              <h3 className="mb-1 text-lg font-semibold">{archive.month.replace('-', ' 年 ')} 月</h3>
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>{archive.count} 篇文章</p>
            </Link>
          ))}
          {archives.length === 0 && <p className="col-span-full py-6 text-center text-sm opacity-70">暂无归档。</p>}
        </div>
      </section>

      <section className="mb-10">
        {sectionHead('软件分类', `${softwareCategories.length} 个分类`)}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {softwareCategories.map(category => (
            <Link
              key={category.id}
              href={`/software?category=${encodeURIComponent(category.slug)}`}
              className="owenfx-card p-6 text-center"
            >
              <h3 className="mb-1 text-lg font-semibold">{category.name}</h3>
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>{category.count} 个软件</p>
            </Link>
          ))}
          {softwareCategories.length === 0 && <p className="col-span-full py-6 text-center text-sm opacity-70">暂无软件分类。</p>}
        </div>
      </section>

      <section>
        {sectionHead('文章分类', `${articleCategories.length} 个分类`)}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articleCategories.map(category => (
            <Link
              key={category.id}
              href={`/articles?category=${encodeURIComponent(category.slug)}`}
              className="owenfx-card p-6 text-center"
            >
              <h3 className="mb-1 text-lg font-semibold">{category.name}</h3>
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>{category.count} 篇文章</p>
            </Link>
          ))}
          {articleCategories.length === 0 && <p className="col-span-full py-6 text-center text-sm opacity-70">暂无文章分类。</p>}
        </div>
      </section>
    </div>
  );
}
