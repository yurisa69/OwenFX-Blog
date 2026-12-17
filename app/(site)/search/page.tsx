import Link from 'next/link';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { readMarkdownFile } from '@/lib/github-articles';
import {
  ARTICLE_SEARCH_FIELDS,
  SEARCH_BODY_CHECK_LIMIT,
  SEARCH_BODY_CONCURRENCY,
  SEARCH_CANDIDATE_LIMIT,
  SEARCH_DISPLAY_LIMIT,
  SEARCH_TAG_LIMIT,
  SEARCH_TAG_REF_LIMIT,
  SOFTWARE_SEARCH_FIELDS,
  buildSearchOrGroup,
  countTermHits,
  countTermHitsInValues,
  matchesAllTerms,
  parseSearchTerms,
  scoreSearchHits,
} from '@/lib/search';
import ArticleCard from '@/components/ArticleCard';

export const metadata: Metadata = {
  title: '全站搜索',
  description: '搜索 OwenFX 的文章、软件和标签。',
  robots: { index: false, follow: true },
};

type TagRef = { name: string; slug: string };
type TagRefs = { tag: TagRef | TagRef[] | null }[] | null;

type ArticleRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_url: string | null;
  github_path: string | null;
  content_markdown: string | null;
  published_at: string | null;
  created_at: string;
  tags: TagRefs;
};

type SoftwareRow = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  developer: string | null;
  version: string | null;
  platform: string | null;
  image_url: string | null;
  introduction_markdown: string | null;
  updated_at: string | null;
  category: { name: string; slug: string } | { name: string; slug: string }[] | null;
  tags: TagRefs;
};

type TagRow = { id: string; name: string; slug: string };

function tagNames(refs: TagRefs): string[] {
  return (refs || []).flatMap(entry => {
    if (Array.isArray(entry.tag)) return entry.tag.map(tag => tag.name);
    return entry.tag ? [entry.tag.name] : [];
  });
}

function timeValue(value: string | null | undefined): number {
  const time = value ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? 0 : time;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || '').trim().slice(0, 80);
  // 多关键词：按空格拆词（清洗通配符、去重、最多 6 个），每个词都要命中某处（AND），
  // 不再要求原文连着出现。拆词与清洗规则见 lib/search.ts。
  const terms = parseSearchTerms(params.q || '');

  if (!terms.length) {
    return (
      <main className="mx-auto max-w-5xl py-10">
        <h1 className="text-2xl font-bold">全站搜索</h1>
        <p className="mt-3 text-sm opacity-70">输入关键词，搜索文章、软件名称、介绍和标签。</p>
      </main>
    );
  }

  const supabase = await createClient();
  const now = new Date().toISOString();
  const publishedFilter = `published_at.is.null,published_at.lte.${now}`;

  // 标签按每词 ilike 查（每词上限 50）；展示区是各词命中标签的并集，上限仍为 50。
  // 标签查询失败时降级为无标签命中，不拖垮整页搜索。
  const tagResults = await Promise.all(terms.map(term => supabase.from('tags')
    .select('id,name,slug')
    .eq('active', true)
    .ilike('name', `%${term}%`)
    .order('name')
    .limit(SEARCH_TAG_LIMIT)));
  const tagsByTerm = tagResults.map(result => (result.data || []) as TagRow[]);
  const tags = [...new Map(tagsByTerm.flat().map(tag => [tag.id, tag])).values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, SEARCH_TAG_LIMIT);

  // 每词命中标签关联的文章/软件 id，稍后以 id.in(...) 并入该词的 or 条件组，
  // 这样只靠标签命中的内容也能进入候选。每词上限 100 个 id，避免请求 URL 过长；
  // 超出的标签关联内容只能靠标题等字段命中进入候选（已知限制）。
  const [articleRefResults, softwareRefResults] = await Promise.all([
    Promise.all(tagsByTerm.map(termTags => (termTags.length
      ? supabase.from('article_tags').select('article_id')
        .in('tag_id', termTags.map(tag => tag.id))
        .limit(SEARCH_TAG_REF_LIMIT)
      : Promise.resolve({ data: [] as { article_id: string }[] })))),
    Promise.all(tagsByTerm.map(termTags => (termTags.length
      ? supabase.from('software_tags').select('software_id')
        .in('tag_id', termTags.map(tag => tag.id))
        .limit(SEARCH_TAG_REF_LIMIT)
      : Promise.resolve({ data: [] as { software_id: string }[] })))),
  ]);
  const articleIdsByTerm = articleRefResults.map(
    result => [...new Set((result.data || []).map(row => row.article_id))],
  );
  const softwareIdsByTerm = softwareRefResults.map(
    result => [...new Set((result.data || []).map(row => row.software_id))],
  );

  // 候选过滤（不再全表拉取）：每词一组 or 条件（命中标题/摘要/正文/标签任一），
  // 链式 .or() 使组间为 AND；文章、软件候选各上限 200，按发布时间/更新时间取最新。
  // 限制：命中总数超过 200 时只判定这 200 条候选，界面总数是候选内命中的数量。
  const articleSelect = 'id,title,slug,excerpt,cover_url,github_path,content_markdown,published_at,created_at,tags:article_tags(tag:tags(name,slug))';
  let articleQuery = supabase.from('articles')
    .select(articleSelect)
    .eq('status', 'published')
    .or(publishedFilter);
  terms.forEach((term, index) => {
    articleQuery = articleQuery.or(
      buildSearchOrGroup(ARTICLE_SEARCH_FIELDS, term, articleIdsByTerm[index]),
    );
  });

  let softwareQuery = supabase.from('software')
    .select('id,title,slug,description,developer,version,platform,image_url,introduction_markdown,updated_at,category:categories!software_category_id_fkey(name,slug),tags:software_tags(tag:tags(name,slug))')
    .eq('status', 'published')
    .or(publishedFilter);
  terms.forEach((term, index) => {
    softwareQuery = softwareQuery.or(
      buildSearchOrGroup(SOFTWARE_SEARCH_FIELDS, term, softwareIdsByTerm[index]),
    );
  });

  // 正文补充候选：正文只在 GitHub、content_markdown 为空的文章，靠上面的 ilike
  // 只能靠标题/摘要/标签进入候选，仅正文命中的会被漏掉。因此再取最近 100 篇
  // 这类文章并入候选，标题/摘要/标签未全命中的才拉 GitHub 正文逐篇比对。
  // 限制：超过 100 篇时更早的文章只按标题/摘要/标签判定，可能漏掉仅正文命中的；
  // content_markdown 已有内容的文章以它为准，不再拉 GitHub 正文。
  const bodyCandidateQuery = supabase.from('articles')
    .select(articleSelect)
    .eq('status', 'published')
    .or(publishedFilter)
    .not('github_path', 'is', null)
    .or('content_markdown.is.null,content_markdown.eq.""')
    .order('published_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(SEARCH_BODY_CHECK_LIMIT);

  const [articleResult, softwareResult, bodyCandidateResult] = await Promise.all([
    articleQuery
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(SEARCH_CANDIDATE_LIMIT),
    softwareQuery
      .order('updated_at', { ascending: false })
      .limit(SEARCH_CANDIDATE_LIMIT),
    bodyCandidateQuery,
  ]);
  if (articleResult.error) throw new Error('搜索内容读取失败：' + articleResult.error.message);
  if (softwareResult.error) throw new Error('搜索内容读取失败：' + softwareResult.error.message);

  // 正文补充查询失败时降级为只用 ilike 候选，搜索页照常可用。
  const articleCandidates = [...new Map(
    [
      ...((articleResult.data || []) as unknown as ArticleRow[]),
      ...((bodyCandidateResult.error ? [] : bodyCandidateResult.data || []) as unknown as ArticleRow[]),
    ].map(article => [article.id, article]),
  ).values()];
  const softwareCandidates = (softwareResult.data || []) as unknown as SoftwareRow[];

  // 文章判定：content_markdown 已有内容优先用它；标题/摘要/标签未全命中且正文
  // 缺失的，才拉 GitHub 正文比对，上限 100 篇、并发 8。超限未拉正文的只按
  // 标题/摘要/标签判定，可能漏掉仅正文命中的（已知限制）。
  const evaluatedArticles = articleCandidates.map(article => {
    const names = tagNames(article.tags);
    return {
      article,
      names,
      metadataAll: matchesAllTerms([article.title, article.excerpt, ...names], terms),
      body: article.content_markdown?.trim() ? article.content_markdown : '',
    };
  });
  const bodyCheck = evaluatedArticles
    .filter(item => !item.metadataAll && !item.body && item.article.github_path)
    .slice(0, SEARCH_BODY_CHECK_LIMIT);
  const fetchedBodies = await mapWithConcurrency(bodyCheck, SEARCH_BODY_CONCURRENCY, async item => {
    try {
      const markdown = await readMarkdownFile(item.article.github_path as string);
      return markdown?.content || '';
    } catch {
      // GitHub 暂时不可用时保留标题/摘要/标签的判定结果。
      return '';
    }
  });
  bodyCheck.forEach((item, index) => { item.body = fetchedBodies[index]; });

  // 相关性粗排：标题命中权重最高，其次摘要，其次标签，其次正文；
  // 分数降序，同分按发布时间降序。
  const matchedArticles = evaluatedArticles
    .filter(item => matchesAllTerms(
      [item.article.title, item.article.excerpt, item.body, ...item.names],
      terms,
    ))
    .map(item => ({
      article: item.article,
      score: scoreSearchHits({
        title: countTermHits(item.article.title, terms),
        secondary: countTermHits(item.article.excerpt, terms),
        tag: countTermHitsInValues(item.names, terms),
        body: countTermHits(item.body, terms),
      }),
    }))
    .sort((a, b) => b.score - a.score
      || timeValue(b.article.published_at || b.article.created_at)
        - timeValue(a.article.published_at || a.article.created_at))
    .map(item => item.article);

  // 软件判定：每词命中标题/描述/介绍/开发者/平台/标签任一；
  // 粗排权重同文章（描述相当于摘要，介绍/开发者/平台相当于正文），同分按更新时间降序。
  const matchedSoftware = softwareCandidates
    .map(item => ({ item, names: tagNames(item.tags) }))
    .filter(({ item, names }) => matchesAllTerms(
      [item.title, item.description, item.introduction_markdown, item.developer, item.platform, ...names],
      terms,
    ))
    .map(({ item, names }) => ({
      item,
      score: scoreSearchHits({
        title: countTermHits(item.title, terms),
        secondary: countTermHits(item.description, terms),
        tag: countTermHitsInValues(names, terms),
        body: countTermHits(item.introduction_markdown, terms)
          + countTermHits(item.developer, terms)
          + countTermHits(item.platform, terms),
      }),
    }))
    .sort((a, b) => b.score - a.score || timeValue(b.item.updated_at) - timeValue(a.item.updated_at))
    .map(({ item }) => item);

  const displayedArticles = matchedArticles.slice(0, SEARCH_DISPLAY_LIMIT);
  const displayedSoftware = matchedSoftware.slice(0, SEARCH_DISPLAY_LIMIT);
  const total = matchedArticles.length + matchedSoftware.length + tags.length;

  return (
    <main className="mx-auto max-w-5xl py-8">
      <div className="mb-7">
        <p className="text-xs font-semibold tracking-[.16em] text-[var(--text-tertiary)]">OWENFX SEARCH</p>
        <h1 className="mt-2 text-2xl font-bold">搜索结果</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          “{query}” · 找到 {total} 项结果
        </p>
      </div>

      {tags.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">标签</h2>
          <div className="flex flex-wrap gap-2">
            {tags.map(tag => (
              <Link key={tag.id} href={'/search?q=' + encodeURIComponent(tag.name)}
                className="rounded-full border px-3 py-1.5 text-sm transition hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--accent-bg)' }}>
                {tag.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mb-9">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">文章</h2>
          <span className="text-xs text-[var(--text-tertiary)]">{matchedArticles.length > SEARCH_DISPLAY_LIMIT ? `共 ${matchedArticles.length} 篇，显示前 ${SEARCH_DISPLAY_LIMIT} 篇` : `${matchedArticles.length} 篇`}</span>
        </div>
        {matchedArticles.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {displayedArticles.map(article => (
              <ArticleCard key={article.id} article={{ id: article.id, slug: article.slug, title: article.title, coverUrl: article.cover_url, description: article.excerpt }} className="transition hover:-translate-y-0.5" />
            ))}
          </div>
        ) : <p className="owenfx-card p-4 text-sm opacity-60">没有匹配的文章。</p>}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">软件</h2>
          <span className="text-xs text-[var(--text-tertiary)]">{matchedSoftware.length > SEARCH_DISPLAY_LIMIT ? `共 ${matchedSoftware.length} 款，显示前 ${SEARCH_DISPLAY_LIMIT} 款` : `${matchedSoftware.length} 款`}</span>
        </div>
        {matchedSoftware.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {displayedSoftware.map(item => {
              const category = Array.isArray(item.category) ? item.category[0] : item.category;
              const itemTags = (item.tags || []).flatMap(entry => {
                if (Array.isArray(entry.tag)) return entry.tag;
                return entry.tag ? [entry.tag] : [];
              });
              return (
                <Link key={item.id} href={'/software/' + item.slug} className="owenfx-card flex aspect-square min-w-0 flex-col items-center justify-center p-4 text-center transition hover:-translate-y-1 sm:p-3">
                  <div className="software-icon-frame mb-3 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center overflow-hidden rounded-2xl">
                    {item.image_url
                      ? <img src={item.image_url} alt={item.title + ' 图标'} width={64} height={64} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      : <span className="text-2xl font-bold" style={{ color: 'var(--accent)' }}>{item.title.slice(0, 1)}</span>}
                  </div>
                  <h3 className="line-clamp-1 w-full text-sm font-semibold">{item.title}</h3>
                  {(() => { const rawTags = itemTags.map(tag => tag.name); const hasLiveTag = rawTags.some(tag => tag === '直播推流' || tag === '直播'); const hasRecordingTag = rawTags.some(tag => tag === '屏幕录制' || tag === '录屏'); const tagLabels: Record<string, string> = { '直播推流': '直播', '屏幕录制': '录屏', '开源免费': '开源免费', '免费开源': '开源免费' }; const cardTags = rawTags.filter(tag => !(hasLiveTag && hasRecordingTag && (tag === '直播推流' || tag === '直播' || tag === '屏幕录制' || tag === '录屏'))).map(tag => tagLabels[tag] || tag); if (hasLiveTag && hasRecordingTag) cardTags.push('直播录屏'); cardTags.sort((a, b) => { const order = ['直播录屏', '开源免费', '直播', '录屏']; const ai = order.indexOf(a); const bi = order.indexOf(b); return (ai === -1 ? order.length : ai) - (bi === -1 ? order.length : bi); }); const maxCardTags = cardTags.some(tag => Array.from(tag).length >= 4) ? 2 : 3; return cardTags.length > 0 ? <div className="mt-2 flex w-full flex-nowrap items-center justify-center gap-1">{cardTags.slice(0, maxCardTags).map(tag => <span key={tag} className="whitespace-nowrap rounded-full px-1.5 py-1 text-[9px] leading-none" style={{ background: 'var(--accent-bg)', color: 'var(--text-secondary)' }}>{tag}</span>)}</div> : null; })()}
                </Link>
              );
            })}
          </div>
        ) : <p className="owenfx-card p-4 text-sm opacity-60">没有匹配的软件。</p>}
      </section>

      {total === 0 && <p className="mt-8 text-center text-sm text-[var(--text-tertiary)]">换一个关键词试试。</p>}
    </main>
  );
}
