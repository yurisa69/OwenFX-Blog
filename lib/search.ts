// 全站搜索的纯逻辑：关键词拆分清洗、PostgREST or 条件拼装、命中计数与相关性粗排。
// 页面（app/(site)/search/page.tsx）负责查 Supabase 与拉 GitHub 正文，这里只做可单测的计算。

/** 最多取前 6 个关键词，超出部分忽略，避免 or 条件组无限膨胀。 */
export const MAX_SEARCH_TERMS = 6;
/** 文章、软件各自的候选上限（Supabase ilike 过滤后最多取回这么多条再做精确判定）。 */
export const SEARCH_CANDIDATE_LIMIT = 200;
/** 文章、软件各自的展示上限，超出时界面提示总数。 */
export const SEARCH_DISPLAY_LIMIT = 50;
/** 标签展示上限（每个词的标签查询也以此为限）。 */
export const SEARCH_TAG_LIMIT = 50;
/** 每词通过标签关联带入候选的 id 上限，防止 id.in(...) 列表过长撑爆请求 URL。 */
export const SEARCH_TAG_REF_LIMIT = 100;
/** 需要拉 GitHub 正文逐篇比对的文章上限，超限部分只按标题/摘要/标签判定。 */
export const SEARCH_BODY_CHECK_LIMIT = 100;
/** 拉 GitHub 正文的并发数。 */
export const SEARCH_BODY_CONCURRENCY = 8;

/** 文章候选过滤的 ilike 字段（标签走 id.in 关联，不在此列）。 */
export const ARTICLE_SEARCH_FIELDS = ['title', 'excerpt', 'content_markdown'] as const;
/** 软件候选过滤的 ilike 字段（标签走 id.in 关联，不在此列）。 */
export const SOFTWARE_SEARCH_FIELDS = [
  'title',
  'description',
  'introduction_markdown',
  'developer',
  'platform',
] as const;

// ilike 通配符（% _ 以及 PostgREST 里等价的 *）、转义符 \，
// 和 PostgREST or 字符串的分隔/分组字符（逗号、括号、双引号）都从词里剔除，
// 这样拼进 or 条件时不需要再做转义，也不会被当成通配符放大匹配范围。
const TERM_STRIP_PATTERN = /[%_*\\,()"]/g;

/**
 * 把用户输入拆成关键词：按空白拆词、清洗通配符与 or 特殊字符、转小写去重、最多 6 个。
 * 清洗后为空的词（如只输入 %%%）直接丢弃；全部为空时返回空数组，页面按未输入处理。
 */
export function parseSearchTerms(raw: string): string[] {
  const terms: string[] = [];
  const seen = new Set<string>();
  for (const token of raw.slice(0, 80).split(/\s+/)) {
    const term = token.replace(TERM_STRIP_PATTERN, '').toLocaleLowerCase();
    if (!term || seen.has(term)) continue;
    seen.add(term);
    terms.push(term);
    if (terms.length >= MAX_SEARCH_TERMS) break;
  }
  return terms;
}

/**
 * 拼一组 PostgREST or 条件：该词命中任一字段、或 id 在标签关联集合内即算命中。
 * term 必须来自 parseSearchTerms（已清洗逗号/括号/引号/通配符），可直接嵌入。
 * 页面对每个词链式调用一次 .or()，组间即 AND：每个词都必须命中某处。
 */
export function buildSearchOrGroup(
  fields: readonly string[],
  term: string,
  taggedIds: readonly string[] = [],
): string {
  const conditions = fields.map(field => `${field}.ilike.%${term}%`);
  if (taggedIds.length > 0) conditions.push(`id.in.(${taggedIds.join(',')})`);
  return conditions.join(',');
}

/** 单个字段值是否包含该词（term 已是小写，这里只把值转小写）。 */
export function includesTerm(value: string | null | undefined, term: string): boolean {
  return Boolean(value && value.toLocaleLowerCase().includes(term));
}

/** 一个字段命中了几个词。 */
export function countTermHits(value: string | null | undefined, terms: readonly string[]): number {
  return terms.filter(term => includesTerm(value, term)).length;
}

/** 一组字段值（如全部标签名）合计命中了几个词，同一个词只计一次。 */
export function countTermHitsInValues(
  values: readonly (string | null | undefined)[],
  terms: readonly string[],
): number {
  return terms.filter(term => values.some(value => includesTerm(value, term))).length;
}

/** 每个词是否都在这组字段值的某处出现过（多关键词 AND 的最终判定）。 */
export function matchesAllTerms(
  values: readonly (string | null | undefined)[],
  terms: readonly string[],
): boolean {
  return terms.every(term => values.some(value => includesTerm(value, term)));
}

/**
 * 相关性粗排分数：标题命中权重最高，其次摘要/描述，其次标签，其次正文/介绍等其余字段。
 * 按各字段命中的词数加权求和；同分时页面再按发布时间/更新时间降序。
 */
export function scoreSearchHits(hits: {
  title: number;
  secondary: number;
  tag: number;
  body: number;
}): number {
  return hits.title * 8 + hits.secondary * 4 + hits.tag * 2 + hits.body;
}
