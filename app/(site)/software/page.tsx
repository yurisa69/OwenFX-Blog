import { createClient } from '@/lib/supabase/server';
import SoftwareLibrary from '@/components/SoftwareLibrary';

export const metadata = {
  title: '软件库',
  description: '浏览免费与开源软件，按分类及平台查找所需工具。',
};

// 筛选与分页都在客户端进行，服务端需拉取全部已发布软件保证数据完整；
// 分批 range 拉取避免单次请求过大，并设安全上限防止异常数据量拖垮页面。
const BATCH_SIZE = 500;
const MAX_ITEMS = 5000;

type SoftwarePageProps = {
  searchParams: Promise<{ category?: string; tag?: string }>;
};

export default async function SoftwarePage({ searchParams }: SoftwarePageProps) {
  const { category: categorySlug, tag: tagSlug } = await searchParams;
  const supabase = await createClient();

  const { data: selectedCategory } = categorySlug
    ? await supabase.from('categories').select('id,name,slug')
      .eq('kind', 'software').eq('active', true).eq('slug', categorySlug).maybeSingle()
    : { data: null };

  const publishedBefore = new Date().toISOString();
  const tagsPromise = supabase.from('tags').select('id,name,slug').eq('active', true).order('name', { ascending: true });

  const softwareRows = [];
  for (let offset = 0; offset < MAX_ITEMS; offset += BATCH_SIZE) {
    const { data } = await supabase.from('software')
      .select('id,title,slug,description,developer,version,platform,image_url,category:categories!software_category_id_fkey(name,slug),tags:software_tags(tag:tags(id,name,slug))')
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${publishedBefore}`)
      .order('updated_at', { ascending: false })
      .range(offset, Math.min(offset + BATCH_SIZE, MAX_ITEMS) - 1);
    if (!data?.length) break;
    softwareRows.push(...data);
    if (data.length < BATCH_SIZE) break;
  }

  const tagsResult = await tagsPromise;

  const items = softwareRows.map((item) => ({
    ...item,
    category: Array.isArray(item.category) ? item.category[0] || null : item.category,
  }));

  return (
    <main className="py-8">
      <h1 className="mb-2 text-2xl font-bold">软件库</h1>
      <p className="mb-6 text-sm opacity-70">浏览免费与开源软件</p>
      <SoftwareLibrary
        items={items}
        tags={tagsResult.data || []}
        initialCategory={selectedCategory?.name ?? '全部'}
        initialTag={tagSlug ?? null}
      />
    </main>
  );
}
