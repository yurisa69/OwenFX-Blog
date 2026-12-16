'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { markdownToHtml } from '@/lib/markdown';
import LoadingSpinner from '@/components/LoadingSpinner';
import { sanitizePastedHtml } from '@/lib/pasted-html-sanitizer';
import { htmlToMarkdown } from '@/lib/article-editor-conversion';
import { autoFixArticleNumbering, validateArticleNumbering } from '@/lib/article-numbering';

type Draft = {
  id?: string;
  title?: string;
  slug?: string;
  excerpt?: string;
  cover_url?: string | null;
  content_markdown?: string;
  status?: string;
  github_blob_sha?: string | null;
};

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}



export default function ArticleEditor({ initial = {} }: { initial?: Draft }) {
  const router = useRouter();
  const richRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'markdown' | 'rich'>('markdown');
  const [title, setTitle] = useState(initial.title || '');
  const [slug, setSlug] = useState(initial.slug || '');
  const [excerpt, setExcerpt] = useState(initial.excerpt || '');
  const [coverUrl, setCoverUrl] = useState(initial.cover_url || null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [content, setContent] = useState(initial.content_markdown || '');
  const contentRef = useRef(content);
  const [status, setStatus] = useState(initial.status === 'published' ? 'published' : 'draft');
  const [githubBlobSha, setGithubBlobSha] = useState(initial.github_blob_sha || '');
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [editorRevision, setEditorRevision] = useState(0);
  const [codeLanguage, setCodeLanguage] = useState('bash');
  const numberingIssues = useMemo(() => validateArticleNumbering(content), [content]);

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  // 富文本初始化异步高亮；不监听每次输入的 content，避免重写 innerHTML 导致光标跳动。
  useEffect(() => {
    let cancelled = false;
    if (mode !== 'rich' || preview) return;

    void markdownToHtml(contentRef.current).then(html => {
      if (!cancelled && richRef.current) richRef.current.innerHTML = html;
    }).catch(error => {
      if (!cancelled) setMessage(error instanceof Error ? error.message : '富文本内容加载失败');
    });

    return () => { cancelled = true; };
  }, [mode, preview, editorRevision]);

  useEffect(() => {
    let cancelled = false;
    if (!preview) return;

    setPreviewLoading(true);
    setPreviewError('');
    void markdownToHtml(content, { articleTitle: title, removeDownloadLinks: true }).then(html => {
      if (!cancelled) setPreviewHtml(html);
    }).catch(error => {
      if (!cancelled) setPreviewError(error instanceof Error ? error.message : '文章预览生成失败');
    }).finally(() => {
      if (!cancelled) setPreviewLoading(false);
    });

    return () => { cancelled = true; };
  }, [preview, content, title]);

  function switchMode(next: 'markdown' | 'rich') {
    if (mode === 'rich' && richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
    setMode(next);
  }

  function runFormat(command: string, value?: string) {
    richRef.current?.focus();
    document.execCommand(command, false, value);
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  function insertCodeBlock() {
    const selectedText = window.getSelection()?.toString() || '';
    const language = codeLanguage;
    const markup = '<pre data-language="' + language + '"><code class="language-' + language + '">' + escapeHtml(selectedText) + '</code></pre><p><br></p>';
    richRef.current?.focus();
    document.execCommand('insertHTML', false, markup);
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  function insertTable() {
    const rows = Math.max(2, Math.min(10, Number(window.prompt('表格行数（2–10，包含表头）', '3')) || 3));
    const columns = Math.max(2, Math.min(8, Number(window.prompt('表格列数（2–8）', '3')) || 3));
    const table = `<table><tbody>${Array.from({ length: rows }, (_, row) => `<tr>${Array.from({ length: columns }, (_, column) => row === 0 ? `<th>表头${column + 1}</th>` : '<td>内容</td>').join('')}</tr>`).join('')}</tbody></table><p><br></p>`;
    richRef.current?.focus();
    document.execCommand('insertHTML', false, table);
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    setCoverUploading(true);
    setMessage('正在安全直传封面到 Cloudflare R2…');
    try {
      const signedResponse = await fetch('/api/admin/r2-upload/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'image', fileName: file.name, contentType: file.type, size: file.size }),
      });
      const signed = await signedResponse.json();
      if (!signedResponse.ok) throw new Error(signed.error || '无法创建 R2 封面上传地址');

      const putResponse = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: signed.headers,
        body: file,
      });
      if (!putResponse.ok) throw new Error('封面上传失败，请检查 R2 存储桶 CORS 配置');

      const completeResponse = await fetch('/api/admin/r2-upload/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: signed.key,
          kind: 'image',
          fileName: file.name,
          alt: title.trim() || file.name,
        }),
      });
      const completed = await completeResponse.json();
      if (!completeResponse.ok) throw new Error(completed.error || 'R2 封面媒体登记失败');
      const url = completed.asset?.public_url;
      if (typeof url !== 'string' || !url.startsWith('https://')) {
        throw new Error('R2 未返回有效的封面公开地址');
      }
      setCoverUrl(url);
      setMessage('封面已上传到 R2，保存文章后生效');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '封面上传失败');
    } finally {
      setCoverUploading(false);
      if (coverFileRef.current) coverFileRef.current.value = '';
    }
  }

  async function uploadImage(file?: File) {
    if (!file) return;
    setUploadBusy(true);
    const isVideo = file.type.startsWith('video/');
    setMessage(isVideo ? '正在安全直传视频到 Cloudflare R2…' : '正在安全直传图片到 Cloudflare R2…');
    try {
      const alt = isVideo ? file.name : (window.prompt('图片替代文字（可选）', file.name) || file.name);
      const kind = isVideo ? 'video' : 'image';
      const signedResponse = await fetch('/api/admin/r2-upload/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, fileName: file.name, contentType: file.type, size: file.size }),
      });
      const signed = await signedResponse.json();
      if (!signedResponse.ok) throw new Error(signed.error || '无法创建 R2 上传地址');

      const putResponse = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: signed.headers,
        body: file,
      });
      if (!putResponse.ok) throw new Error('R2 文件上传失败，请检查存储桶 CORS 配置');

      const completeResponse = await fetch('/api/admin/r2-upload/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: signed.key, kind, fileName: file.name, alt }),
      });
      const completed = await completeResponse.json();
      if (!completeResponse.ok) throw new Error(completed.error || 'R2 文件登记失败');
      const url = completed.asset.public_url;

      if (isVideo) {
        const link = `[视频：${file.name.replace(/[\[\]]/g, '')}](${url})`;
        if (mode === 'markdown') setContent(value => `${value}${value ? '\n\n' : ''}${link}`);
        else if (richRef.current) {
          richRef.current.focus();
          document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(file.name)}</a>`);
          setContent(htmlToMarkdown(richRef.current.innerHTML));
        }
        setMessage('视频已直传 R2，媒体元数据已登记');
      } else {
        if (mode === 'markdown') {
          setContent(value => `${value}${value ? '\n\n' : ''}![${alt}](${url})`);
        } else if (richRef.current) {
          richRef.current.focus();
          document.execCommand('insertHTML', false, `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`);
          setContent(htmlToMarkdown(richRef.current.innerHTML));
        }
        setMessage('图片已直传 R2，并插入文章');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '媒体上传失败');
    } finally {
      setUploadBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function repairAndRecheck() {
    const source = mode === 'rich' && richRef.current
      ? htmlToMarkdown(richRef.current.innerHTML)
      : content;
    const result = autoFixArticleNumbering(source);
    setContent(result.markdown);
    setEditorRevision(value => value + 1);
    const remaining = validateArticleNumbering(result.markdown);

    if (remaining.length === 0) {
      setMessage(`已修正 ${result.fixedCount} 处标题层级或编号，自动检查通过。请确认内容后点击「更新发布」。`);
      return;
    }

    setMessage(`已修正 ${result.fixedCount} 处标题层级或编号，仍有 ${remaining.length} 项需要处理；文章尚未提交。`);
  }

  async function save(nextStatus: 'draft' | 'published' = 'draft') {
    if (!title.trim() || !slug.trim()) {
      setMessage('请先填写文章标题和 Slug');
      return;
    }
    if (/[：:]/.test(title)) {
      setMessage('文章标题请勿使用冒号（：或 :），请改用空格或破折号。');
      return;
    }
    const finalContent = mode === 'rich' && richRef.current ? htmlToMarkdown(richRef.current.innerHTML) : content;
    const finalIssues = nextStatus === 'published' ? validateArticleNumbering(finalContent) : [];
    if (finalIssues.length > 0) {
      setContent(finalContent);
      setMessage('发布前复检发现 ' + finalIssues.length + ' 项标题层级或编号问题，请修正后再发布。');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const saveUrl = initial.id ? `/api/admin/articles/${initial.id}` : '/api/admin/articles';
      const requestId = crypto.randomUUID();
      const saveBody = JSON.stringify({ title, slug, excerpt, cover_url: coverUrl, content_markdown: finalContent, status: nextStatus, ...(initial.id ? { github_blob_sha: githubBlobSha, request_id: requestId } : {}) });
      let response = await fetch(saveUrl, {
        method: initial.id ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: saveBody,
      });
      let result = await response.json();
      if (!response.ok && result.sync_pending && typeof result.sync_job_id === 'string') {
        const retryResponse = await fetch(`/api/admin/articles/sync/${encodeURIComponent(result.sync_job_id)}/retry`, { method: 'POST' });
        const retryResult = await retryResponse.json();
        if (retryResponse.ok) {
          response = retryResponse;
          result = { ...retryResult, id: retryResult.article_id };
        } else if (retryResult.requires_original_request === true) {
          response = await fetch(saveUrl, {
            method: initial.id ? 'PATCH' : 'POST',
            headers: { 'content-type': 'application/json' },
            body: saveBody,
          });
          result = await response.json();
          if (!response.ok) {
            throw new Error(`${result.error || '原始保存请求重试失败'}（任务 ID：${typeof result.sync_job_id === 'string' ? result.sync_job_id : '未知'}）`);
          }
        } else {
          throw new Error(`${result.error || '保存失败'}；自动同步恢复未完成：${retryResult.error || '请稍后重试'}（任务 ID：${result.sync_job_id}）`);
        }
      }
      if (!response.ok) throw new Error(result.error || '保存失败');
      setStatus(nextStatus);
      if (typeof result.github_blob_sha === 'string') setGithubBlobSha(result.github_blob_sha);
      setMessage(nextStatus === 'published' ? '文章已发布' : '草稿已保存');
      if (!initial.id && result.id) router.replace(`/admin/articles/${result.id}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5">
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block text-sm">文章标题
        <input value={title} onChange={event => {
          setTitle(event.target.value);
          if (!initial.id && !slug) setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `article-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
        }} maxLength={160} className="admin-input mt-2" placeholder="输入文章标题" />
        <span className="mt-1 block text-xs" style={{ color: 'var(--text-tertiary)' }}>标题请勿使用中文或英文冒号，可用空格或破折号分隔。</span>
      </label>
      <label className="block text-sm">URL Slug
        <input value={slug} onChange={event => setSlug(event.target.value)} className="admin-input mt-2" placeholder="my-first-post" />
        <span className="mt-1 block text-xs" style={{ color: 'var(--text-tertiary)' }}>仅使用小写英文字母、数字和连字符</span>
      </label>
    </div>

    <label className="block text-sm">文章摘要
      <textarea value={excerpt} onChange={event => setExcerpt(event.target.value)} maxLength={300} rows={2} className="admin-input mt-2" placeholder="简要介绍这篇文章" />
    </label>

    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">文章封面</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-tertiary)' }}>支持 JPG、PNG、WebP、GIF、AVIF，最大 20 MB；文章卡片统一使用 16:9 展示，推荐封面尺寸 1920 × 1080。其他比例图片会按 16:9 封面框裁切显示，保持卡片视觉统一。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={coverFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={event => void uploadCover(event.target.files?.[0])}
          />
          <button type="button" className="admin-tab" disabled={coverUploading || busy} onClick={() => coverFileRef.current?.click()}>
            {coverUploading ? '封面上传中…' : coverUrl ? '更换封面' : '上传封面'}
          </button>
          {coverUrl && (
            <button type="button" className="admin-tab" disabled={coverUploading || busy} onClick={() => setCoverUrl(null)}>
              移除封面
            </button>
          )}
        </div>
      </div>
      {coverUrl ? (
        <div className="relative aspect-video w-full max-w-2xl overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={coverUrl} alt={`${title || '文章'}封面预览`} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      ) : (
        <div className="flex aspect-video w-full max-w-2xl items-center justify-center rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--border-color)', color: 'var(--text-tertiary)', background: 'var(--bg-secondary)' }}>
          尚未设置封面
        </div>
      )}
    </section>

    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-2">
        <button type="button" className={`admin-tab ${mode === 'markdown' ? 'active' : ''}`} onClick={() => switchMode('markdown')}>Markdown</button>
        <button type="button" className={`admin-tab ${mode === 'rich' ? 'active' : ''}`} onClick={() => switchMode('rich')}>富文本</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime" className="hidden" onChange={event => void uploadImage(event.target.files?.[0])} />
        <button type="button" className="admin-tab" disabled={uploadBusy} onClick={() => fileRef.current?.click()}>{uploadBusy ? <><LoadingSpinner size={14} className="mr-1.5" />上传中…</> : '上传 R2 媒体'}</button>
        <button type="button" className="admin-tab" onClick={() => setPreview(!preview)}>{preview ? '返回编辑' : '预览文章'}</button>
      </div>
    </div>

    {preview ? <article className="admin-preview prose-block">
      {previewLoading ? <p className="flex items-center gap-2"><LoadingSpinner size={16} />正在生成预览…</p> : previewError ? <p role="alert">{previewError}</p> : <div dangerouslySetInnerHTML={{ __html: previewHtml }} />}
    </article> :
      mode === 'markdown' ? <textarea value={content} onChange={event => setContent(event.target.value)} rows={22} className="admin-input font-mono text-sm leading-7" placeholder={'# 文章标题\n\n在这里编写 Markdown 内容…'} /> :
        <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap gap-1 border-b p-2" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
            <button className="admin-tool" type="button" onClick={() => runFormat('bold')}><b>B</b></button>
            <button className="admin-tool" type="button" onClick={() => runFormat('italic')}><i>I</i></button>
            <button className="admin-tool" type="button" onClick={() => runFormat('formatBlock', 'h2')}>H2</button>
            <button className="admin-tool" type="button" onClick={() => runFormat('formatBlock', 'h3')}>H3</button>
            <button className="admin-tool" type="button" onClick={() => runFormat('insertUnorderedList')}>• 列表</button>
            <button className="admin-tool" type="button" onClick={() => runFormat('insertOrderedList')}>1. 编号</button>
            <select className="admin-tool" aria-label="代码语言" value={codeLanguage} onChange={event => setCodeLanguage(event.target.value)}>
              <option value="bash">Bash</option>
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="jsx">JSX</option>
              <option value="tsx">TSX</option>
              <option value="python">Python</option>
              <option value="html">HTML</option>
              <option value="css">CSS</option>
              <option value="json">JSON</option>
              <option value="sql">SQL</option>
              <option value="yaml">YAML</option>
              <option value="markdown">Markdown</option>
              <option value="java">Java</option>
              <option value="go">Go</option>
              <option value="rust">Rust</option>
              <option value="c">C</option>
              <option value="cpp">C++</option>
              <option value="csharp">C#</option>
              <option value="php">PHP</option>
              <option value="ruby">Ruby</option>
              <option value="kotlin">Kotlin</option>
              <option value="swift">Swift</option>
              <option value="dart">Dart</option>
              <option value="vue">Vue</option>
              <option value="svelte">Svelte</option>
              <option value="scss">SCSS</option>
              <option value="docker">Dockerfile</option>
              <option value="toml">TOML</option>
              <option value="ini">INI</option>
              <option value="xml">XML</option>
              <option value="powershell">PowerShell</option>
              <option value="graphql">GraphQL</option>
              <option value="diff">Diff</option>
              <option value="http">HTTP</option>
              <option value="nginx">Nginx</option>
              <option value="plaintext">纯文本</option>
            </select>
            <button className="admin-tool" type="button" onClick={insertCodeBlock}>插入代码块</button>
            <button className="admin-tool" type="button" onClick={() => runFormat('insertHorizontalRule')}>分隔线</button>
            <button className="admin-tool" type="button" onClick={() => runFormat('formatBlock', 'blockquote')}>引用</button>
            <button className="admin-tool" type="button" onClick={() => {
              const url = window.prompt('输入 https:// 链接地址');
              if (url && /^https?:\/\//i.test(url)) runFormat('createLink', url);
            }}>插入链接</button>
            <button className="admin-tool" type="button" onClick={insertTable}>插入表格</button>
          </div>
          <div ref={richRef} contentEditable suppressContentEditableWarning onInput={event => setContent(htmlToMarkdown(event.currentTarget.innerHTML))}
            onPaste={event => {
              const html = event.clipboardData.getData('text/html');
              if (html) {
                event.preventDefault();
                const sanitizedHtml = sanitizePastedHtml(html);
                if (sanitizedHtml) {
                  document.execCommand('insertHTML', false, sanitizedHtml);
                } else {
                  document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
                }
                setContent(htmlToMarkdown(event.currentTarget.innerHTML));
              }
            }}
            className="admin-rich prose-block min-h-[420px] p-5 outline-none" data-placeholder="开始写作…" />
        </div>
    }

    {content.trim() && (
      <section className="mt-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }} role="status" aria-live="polite">
        <p className="text-sm font-semibold">
          {numberingIssues.length > 0 ? '文章编号检查：发现 ' + numberingIssues.length + ' 项需要调整' : '文章编号检查：未发现问题'}
        </p>
        {numberingIssues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {numberingIssues.map((issue, index) => (
              <li key={issue.line + '-' + index}>
                第 {issue.line} 行：{issue.message}
                <span className="ml-1 opacity-70">（{issue.heading}）</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    )}

    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
      <p className="text-sm" aria-live="polite" style={{ color: message.includes('失败') || message.includes('不能为空') ? 'var(--danger)' : 'var(--text-secondary)' }}>{message || `${content.length.toLocaleString()} 字符 · 当前状态：${status === 'published' ? '已发布' : '草稿'}`}</p>
      <div className="flex gap-2">
        <button type="button" disabled={busy || uploadBusy || coverUploading} onClick={() => void save('draft')} className="owenfx-btn owenfx-btn-ghost">{busy ? <><LoadingSpinner size={14} className="mr-1.5" />保存中…</> : '保存草稿'}</button>
        <button type="button" disabled={busy || uploadBusy || coverUploading} onClick={() => numberingIssues.length > 0 ? repairAndRecheck() : void save('published')} className="owenfx-btn owenfx-btn-primary">{busy ? <><LoadingSpinner size={14} className="mr-1.5" />处理中…</> : numberingIssues.length > 0 ? '修正更新' : status === 'published' ? '更新发布' : '发布文章'}</button>
      </div>
    </div>

    <style jsx>{`
      .admin-input{display:block;width:100%;border:1px solid var(--border-color);border-radius:10px;background:var(--bg-secondary);color:var(--text-primary);padding:11px 13px;outline:none}
      .admin-input:focus{border-color:var(--accent)}
      .admin-tab,.admin-tool{border:1px solid var(--border-color);border-radius:8px;padding:7px 12px;font-size:13px;color:var(--text-secondary)}
      .admin-tab.active{background:var(--accent-bg);border-color:var(--accent);color:var(--accent)}
      .admin-tool:hover{background:var(--bg-tertiary);color:var(--text-primary)}
      .admin-rich{color:var(--text-primary);line-height:1.8}
      .admin-rich:empty:before{content:attr(data-placeholder);color:var(--text-tertiary)}
      .admin-rich :global(img){max-width:100%;height:auto;border-radius:10px}
      .admin-rich :global(table){width:100%;border-collapse:collapse}
      .admin-rich :global(th),.admin-rich :global(td){border:1px solid var(--border-color);padding:8px;text-align:left}
      .admin-preview{padding:24px;border:1px solid var(--border-color);border-radius:12px;line-height:1.8;overflow-wrap:anywhere}
      .admin-preview :global(h1){font-size:2rem;font-weight:800;margin:1.2em 0 .5em}
      .admin-preview :global(h2){font-size:1.5rem;font-weight:750;margin:1.1em 0 .5em}
      .admin-preview :global(h3){font-size:1.2rem;font-weight:700;margin:1em 0 .5em}
      .admin-preview :global(pre){padding:14px;border-radius:10px;background:var(--bg-secondary);overflow:auto}
      .admin-preview :global(code){font-family:var(--font-geist-mono)}
      .admin-preview :global(blockquote){border-left:3px solid var(--accent);padding-left:14px;color:var(--text-secondary)}
      .admin-preview :global(img){max-width:100%;height:auto;border-radius:10px}
      .admin-preview :global(table){width:100%;border-collapse:collapse}
      .admin-preview :global(th),.admin-preview :global(td){border:1px solid var(--border-color);padding:8px;text-align:left}
    `}</style>
  </div>;
}
