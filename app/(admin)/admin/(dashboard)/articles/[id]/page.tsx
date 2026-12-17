import { notFound } from 'next/navigation';
import { requireContentEditor } from '@/lib/admin-auth';
import { readMarkdownFileFresh } from '@/lib/github-articles';
import ArticleEditor from '@/components/admin/ArticleEditor';

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireContentEditor();
  const { id } = await params;
  const { data } = await supabase.from('articles')
    .select('id,title,slug,excerpt,cover_url,category_id,seo_title,seo_description,status,github_path,github_sha,content_hash,tags:article_tags(tag:tags(name))')
    .eq('id', id).maybeSingle();
  if (!data) notFound();

  let content = '';
  let github_blob_sha = '';
  if (data.github_path) {
    const file = await readMarkdownFileFresh(data.github_path);
    if (!file) throw new Error('GitHub 中找不到这篇文章的 Markdown 文件，请检查 GitHub 仓库配置。');
    content = file.content;
    github_blob_sha = file.sha;
  }

  const tag_names = ((data.tags || []) as Array<{ tag?: { name?: string } | { name?: string }[] | null }>)
    .map(entry => (Array.isArray(entry.tag) ? entry.tag[0]?.name : entry.tag?.name) || '')
    .filter(Boolean)
    .sort((a, b) => Array.from(a).length - Array.from(b).length);
  return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">编辑文章</h2><a className="admin-nav-link" href={`/admin/articles/${id}/history`}>版本历史</a></div><ArticleEditor initial={{ ...data, tag_names, content_markdown: content, github_blob_sha }} /></div>;
}
