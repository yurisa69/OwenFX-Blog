export type ArticleWriteInput = {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  status: 'draft' | 'published';
  expectedBlobSha: string | null;
  coverUrl?: string | null;
  categoryId?: string | null;
  tagNames?: string[];
  seoTitle?: string | null;
  seoDescription?: string | null;
};

export type ArticleInputValidation =
  | { ok: true; value: ArticleWriteInput }
  | { ok: false; status: number; error: string };

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateArticleWriteInput(
  input: unknown,
  mode: 'create' | 'update',
): ArticleInputValidation {
  const value = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};

  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const slug = typeof value.slug === 'string' ? value.slug.trim() : '';
  const content = typeof value.content_markdown === 'string' ? value.content_markdown : '';
  const excerpt = typeof value.excerpt === 'string' ? value.excerpt.trim().slice(0, 300) : '';
  const status = value.status === 'published' ? 'published' : 'draft';
  const expectedBlobSha = typeof value.github_blob_sha === 'string' && value.github_blob_sha.length > 0
    ? value.github_blob_sha
    : null;

  if (/[：:]/.test(title)) {
    return { ok: false, status: 400, error: '文章标题不能包含中文或英文冒号，请改用空格或破折号。' };
  }
  const hasCoverUrl = Object.prototype.hasOwnProperty.call(value, 'cover_url');
  let coverUrl: string | null = null;
  if (hasCoverUrl) {
    if (value.cover_url === null || (typeof value.cover_url === 'string' && value.cover_url.trim() === '')) {
      coverUrl = null;
    } else if (typeof value.cover_url === 'string' && value.cover_url.length <= 2048) {
      const normalizedCoverUrl = value.cover_url.trim();
      try {
        const parsed = new URL(normalizedCoverUrl);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('invalid cover URL');
        coverUrl = normalizedCoverUrl;
      } catch {
        return { ok: false, status: 400, error: '封面地址必须是有效的 HTTPS URL，且不能包含登录凭据' };
      }
    } else {
      return { ok: false, status: 400, error: '封面地址格式无效或长度超过限制' };
    }
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  let categoryId: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(value, 'category_id')) {
    if (value.category_id === null || value.category_id === '') categoryId = null;
    else if (typeof value.category_id === 'string' && uuidPattern.test(value.category_id)) categoryId = value.category_id;
    else return { ok: false, status: 400, error: '文章分类格式无效' };
  }
  let tagNames: string[] | undefined;
  if (Object.prototype.hasOwnProperty.call(value, 'tag_names')) {
    if (!Array.isArray(value.tag_names)) return { ok: false, status: 400, error: '标签格式无效' };
    const seen = new Set<string>();
    tagNames = [];
    for (const raw of value.tag_names) {
      if (typeof raw !== 'string') return { ok: false, status: 400, error: '标签格式无效' };
      const name = raw.trim().replace(/^#+/, '').trim();
      if (!name) continue;
      if (Array.from(name).length > 30) return { ok: false, status: 400, error: '每个标签不能超过30字' };
      const key = name.toLowerCase();
      if (!seen.has(key)) { seen.add(key); tagNames.push(name); }
    }
    if (tagNames.length > 10) return { ok: false, status: 400, error: '标签最多10个' };
  }
  let seoTitle: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(value, 'seo_title')) {
    if (value.seo_title === null || (typeof value.seo_title === 'string' && !value.seo_title.trim())) seoTitle = null;
    else if (typeof value.seo_title === 'string' && value.seo_title.trim().length <= 160) seoTitle = value.seo_title.trim();
    else return { ok: false, status: 400, error: 'SEO 标题不能超过160字' };
  }
  let seoDescription: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(value, 'seo_description')) {
    if (value.seo_description === null || (typeof value.seo_description === 'string' && !value.seo_description.trim())) seoDescription = null;
    else if (typeof value.seo_description === 'string' && value.seo_description.trim().length <= 300) seoDescription = value.seo_description.trim();
    else return { ok: false, status: 400, error: 'SEO 描述不能超过300字' };
  }

  if (mode === 'update' && !expectedBlobSha) {
    return { ok: false, status: 428, error: '编辑器缺少文章版本标识，请刷新页面后重试。' };
  }

  if (mode === 'create') {
    if (!title || title.length > 160) {
      return { ok: false, status: 400, error: '标题不能为空且不能超过160字' };
    }
    if (!slugPattern.test(slug) || slug.length > 180) {
      return { ok: false, status: 400, error: 'Slug 仅允许小写字母、数字和连字符' };
    }
  } else if (!title || title.length > 160 || !slugPattern.test(slug) || slug.length > 180) {
    return { ok: false, status: 400, error: '请检查标题和 Slug 格式' };
  }

  if (status === 'published' && !content.trim()) {
    return { ok: false, status: 400, error: '发布前请先填写文章正文' };
  }
  if (content.length > 500000) {
    return { ok: false, status: 413, error: '文章内容过大' };
  }

  return {
    ok: true,
    value: { title, slug, content, excerpt, status, expectedBlobSha, ...(hasCoverUrl ? { coverUrl } : {}), ...(categoryId !== undefined ? { categoryId } : {}), ...(tagNames !== undefined ? { tagNames } : {}), ...(seoTitle !== undefined ? { seoTitle } : {}), ...(seoDescription !== undefined ? { seoDescription } : {}) },
  };
}
