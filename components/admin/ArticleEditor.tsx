'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { markdownToHtml } from '@/lib/markdown';
import LoadingSpinner from '@/components/LoadingSpinner';
import { sanitizePastedHtml } from '@/lib/pasted-html-sanitizer';
import { htmlToMarkdown } from '@/lib/article-editor-conversion';
import { autoFixArticleNumbering, hasArticleHeadingNumber, nextArticleHeadingPrefix, stripArticleHeadingNumber, validateArticleNumbering } from '@/lib/article-numbering';

type Draft = {
  id?: string;
  title?: string;
  slug?: string;
  excerpt?: string;
  cover_url?: string | null;
  category_id?: string | null;
  tag_names?: string[];
  seo_title?: string | null;
  seo_description?: string | null;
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
  const savedRangeRef = useRef<Range | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'markdown' | 'rich'>('rich');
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
  const [message, setMessageState] = useState<{ text: string; kind: 'info' | 'error' }>({ text: '', kind: 'info' });
  function setMessage(text: string, kind: 'info' | 'error' = 'info') { setMessageState({ text, kind }); }
  const [preview, setPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [editorRevision, setEditorRevision] = useState(0);
  const [codeLanguage, setCodeLanguage] = useState('bash');
  const [categoryId, setCategoryId] = useState(initial.category_id || '');
  const [tagText, setTagText] = useState((initial.tag_names || []).join('，'));
  const [seoTitle, setSeoTitle] = useState(initial.seo_title || '');
  const [seoDescription, setSeoDescription] = useState(initial.seo_description || '');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [allTags, setAllTags] = useState<Array<{ id: string; name: string }>>([]);
  const slugTouchedRef = useRef(Boolean(initial.id));
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isArchived = initial.status === 'archived';
  const isTrashed = initial.status === 'trashed';
  const draftKey = 'owenfx-article-draft:' + (initial.id || 'new');
  const [initialSnapshot, setInitialSnapshot] = useState(() => JSON.stringify({ title: initial.title || '', slug: initial.slug || '', excerpt: initial.excerpt || '', content: initial.content_markdown || '', categoryId: initial.category_id || '', tagText: (initial.tag_names || []).join('，'), seoTitle: initial.seo_title || '', seoDescription: initial.seo_description || '', coverUrl: initial.cover_url || null }));
  const restoredRef = useRef(false);
  const numberingIssues = useMemo(() => validateArticleNumbering(content), [content]);
  const saveRef = useRef<(status: 'draft' | 'published') => Promise<void>>(async () => {});

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/categories').then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (cancelled) return;
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.tags)) setAllTags(data.tags);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const snapshot = JSON.stringify({ title, slug, excerpt, content, categoryId, tagText, seoTitle, seoDescription, coverUrl });
  const dirty = snapshot !== initialSnapshot;

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as Record<string, unknown>;
      const pick = (key: string, fallback: string) => typeof draft[key] === 'string' ? draft[key] as string : fallback;
      const restored = {
        title: pick('title', title), slug: pick('slug', slug), excerpt: pick('excerpt', excerpt),
        content: pick('content', content), categoryId: pick('categoryId', categoryId),
        tagText: pick('tagText', tagText), seoTitle: pick('seoTitle', seoTitle),
        seoDescription: pick('seoDescription', seoDescription),
      };
      if (JSON.stringify({ ...restored, coverUrl }) === initialSnapshot) return;
      setTitle(restored.title); setSlug(restored.slug); setExcerpt(restored.excerpt);
      setContent(restored.content); setCategoryId(restored.categoryId); setTagText(restored.tagText);
      setSeoTitle(restored.seoTitle); setSeoDescription(restored.seoDescription);
      if (restored.slug) slugTouchedRef.current = true;
      setEditorRevision(value => value + 1);
      setMessage('已恢复本地自动保存的草稿，保存成功后自动清除。');
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ title, slug, excerpt, content, categoryId, tagText, seoTitle, seoDescription }));
      } catch {}
    }, 1000);
    return () => clearTimeout(timer);
  }, [dirty, draftKey, title, slug, excerpt, content, categoryId, tagText, seoTitle, seoDescription]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!busy && !isTrashed) void saveRef.current('draft');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [busy, isTrashed]);

  // 富文本初始化异步高亮；不监听每次输入的 content，避免重写 innerHTML 导致光标跳动。
  useEffect(() => {
    let cancelled = false;
    if (mode !== 'rich' || preview) return;

    void markdownToHtml(contentRef.current).then(html => {
      if (!cancelled && richRef.current) richRef.current.innerHTML = html;
    }).catch(error => {
      if (!cancelled) setMessage(error instanceof Error ? error.message : '富文本内容加载失败', 'error');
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

  // 工具栏点击会让编辑区失焦并丢选区，先保存 Range，执行命令前恢复。
  function saveSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !richRef.current) return;
    const range = selection.getRangeAt(0);
    if (richRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection() {
    richRef.current?.focus();
    const selection = window.getSelection();
    if (!selection || !savedRangeRef.current) return;
    selection.removeAllRanges();
    selection.addRange(savedRangeRef.current);
  }

  function currentBlockTag(): string {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return '';
    let node: Node | null = selection.getRangeAt(0).startContainer;
    while (node && node !== richRef.current) {
      if (node instanceof HTMLElement && /^(H1|H2|H3|H4|H5|H6|P|BLOCKQUOTE|LI|PRE)$/.test(node.tagName)) return node.tagName;
      node = node.parentNode;
    }
    return '';
  }

  function currentBlockElement(): HTMLElement | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    let node: Node | null = selection.getRangeAt(0).startContainer;
    while (node && node !== richRef.current) {
      if (node instanceof HTMLElement && /^(H1|H2|H3|H4|H5|H6|P|BLOCKQUOTE|LI|PRE)$/.test(node.tagName)) return node;
      node = node.parentNode;
    }
    return null;
  }

  function runFormat(command: string, value?: string) {
    restoreSelection();
    let finalValue = value;
    const headingLevel = value && /^H[123]$/.test(value.toUpperCase())
      ? Number(value.slice(1)) as 1 | 2 | 3 : null;
    const togglingOff = command === 'formatBlock' && value
      ? currentBlockTag() === value.toUpperCase() : false;
    if (command === 'formatBlock' && value) {
      finalValue = togglingOff ? 'P' : value.toUpperCase();
    }
    // 编号按转换前的正文计算，避免把当前块算进去。
    const numberPrefix = headingLevel && !togglingOff && richRef.current
      ? nextArticleHeadingPrefix(htmlToMarkdown(richRef.current.innerHTML), headingLevel) : '';
    document.execCommand(command, false, finalValue);
    if (headingLevel) {
      const block = currentBlockElement();
      if (block) {
        const text = block.textContent || '';
        if (togglingOff) {
          const stripped = stripArticleHeadingNumber(text);
          if (stripped !== text) block.textContent = stripped;
        } else if (!text.trim()) {
          block.textContent = numberPrefix + '标题';
          const range = document.createRange();
          const textNode = block.firstChild;
          if (textNode) {
            range.setStart(textNode, numberPrefix.length);
            range.setEnd(textNode, numberPrefix.length + 2);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
          }
        } else if (!hasArticleHeadingNumber(text, headingLevel)) {
          block.insertBefore(document.createTextNode(numberPrefix), block.firstChild);
        }
      }
    }
    saveSelection();
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  function insertCodeBlock() {
    restoreSelection();
    const selectedText = window.getSelection()?.toString() || '';
    const language = codeLanguage;
    const markup = '<pre data-language="' + language + '"><code class="language-' + language + '">' + escapeHtml(selectedText) + '</code></pre><p><br></p>';
    document.execCommand('insertHTML', false, markup);
    saveSelection();
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  function insertTable() {
    const rows = Math.max(2, Math.min(10, Number(window.prompt('表格行数（2–10，包含表头）', '3')) || 3));
    const columns = Math.max(2, Math.min(8, Number(window.prompt('表格列数（2–8）', '3')) || 3));
    const table = `<table><tbody>${Array.from({ length: rows }, (_, row) => `<tr>${Array.from({ length: columns }, (_, column) => row === 0 ? `<th>表头${column + 1}</th>` : '<td>内容</td>').join('')}</tr>`).join('')}</tbody></table><p><br></p>`;
    restoreSelection();
    document.execCommand('insertHTML', false, table);
    saveSelection();
    if (richRef.current) setContent(htmlToMarkdown(richRef.current.innerHTML));
  }

  function insertMarkdownAtCursor(text: string) {
    const textarea = textareaRef.current;
    if (!textarea) { setContent(value => `${value}${value ? '\n\n' : ''}${text}`); return; }
    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? start;
    const next = content.slice(0, start) + text + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const pos = start + text.length;
      textarea.setSelectionRange(pos, pos);
    });
  }

  // Markdown 工具栏：包裹或行首插入，保留光标/选区位置。
  function applyMarkdownEdit(next: string, selectStart: number, selectEnd: number) {
    setContent(next);
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(selectStart, selectEnd);
    });
  }

  function wrapMarkdown(before: string, after: string, placeholder: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    applyMarkdownEdit(next, start + before.length, start + before.length + selected.length);
  }

  // 标题按钮按写作规范自动带编号：一、 / 1. / ①，编号是真实文字。
  function applyMarkdownHeading(level: 1 | 2 | 3) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = content.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = content.length;
    const block = content.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    const hashes = '#'.repeat(level) + ' ';
    const already = lines.every(line => line.startsWith(hashes));
    let placeholderStart = -1;
    const nextLines = lines.map((line, index) => {
      const text = stripArticleHeadingNumber(line.replace(/^#{1,6}\s+/, '').trim());
      if (already) return text;
      const numberPrefix = nextArticleHeadingPrefix(content.slice(0, lineStart), level, index);
      const headingText = text || '标题';
      if (!text && placeholderStart === -1) {
        placeholderStart = lineStart + hashes.length + numberPrefix.length;
      }
      return hashes + numberPrefix + headingText;
    });
    const nextBlock = nextLines.join('\n');
    const next = content.slice(0, lineStart) + nextBlock + content.slice(lineEnd);
    if (placeholderStart >= 0) applyMarkdownEdit(next, placeholderStart, placeholderStart + 2);
    else applyMarkdownEdit(next, lineStart, lineStart + nextBlock.length);
  }

  function prefixMarkdownLines(kind: 'quote' | 'list' | 'ordered') {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = content.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = content.length;
    const block = content.slice(lineStart, lineEnd) || '正文';
    const lines = block.split('\n');
    let nextLines: string[];
    if (kind === 'quote') {
      const already = lines.every(line => line.startsWith('> '));
      nextLines = lines.map(line => already ? line.slice(2) : '> ' + line);
    } else if (kind === 'list') {
      const already = lines.every(line => line.startsWith('- '));
      nextLines = lines.map(line => already ? line.slice(2) : '- ' + line.replace(/^\d+\.\s+/, ''));
    } else {
      const already = lines.every(line => /^\d+\.\s/.test(line));
      nextLines = lines.map((line, index) => already ? line.replace(/^\d+\.\s+/, '') : `${index + 1}. ` + line.replace(/^-\s+/, ''));
    }
    const nextBlock = nextLines.join('\n');
    const next = content.slice(0, lineStart) + nextBlock + content.slice(lineEnd);
    applyMarkdownEdit(next, lineStart, lineStart + nextBlock.length);
  }

  function insertMarkdownBlock(block: string, selectOffset: number, selectLength: number) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const before = content.slice(0, start);
    const after = content.slice(end);
    const lead = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
    const trail = after && !after.startsWith('\n\n') ? (after.startsWith('\n') ? '\n' : '\n\n') : '';
    const next = before + lead + block + trail + after;
    const pos = start + lead.length + selectOffset;
    applyMarkdownEdit(next, pos, pos + selectLength);
  }

  function insertMarkdownCodeBlock() {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const selected = content.slice(start, end) || '代码';
    const fence = '```' + codeLanguage + '\n';
    insertMarkdownBlock(fence + selected + '\n```', fence.length, selected.length);
  }

  function insertMarkdownLink() {
    const url = window.prompt('输入 https:// 链接地址');
    if (!url || !/^https?:\/\//i.test(url)) return;
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? start;
    const selected = content.slice(start, end) || '链接文字';
    const text = `[${selected}](${url})`;
    applyMarkdownEdit(content.slice(0, start) + text + content.slice(end), start + 1, start + 1 + selected.length);
  }

  function insertMarkdownTable() {
    const table = '| 表头1 | 表头2 |\n| --- | --- |\n| 内容 | 内容 |';
    insertMarkdownBlock(table, 2, 3);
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
          size: file.size,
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
      setMessage(error instanceof Error ? error.message : '封面上传失败', 'error');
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
        body: JSON.stringify({ key: signed.key, kind, fileName: file.name, alt, size: file.size }),
      });
      const completed = await completeResponse.json();
      if (!completeResponse.ok) throw new Error(completed.error || 'R2 文件登记失败');
      const url = completed.asset.public_url;

      if (isVideo) {
        const link = `[视频：${file.name.replace(/[\[\]]/g, '')}](${url})`;
        if (mode === 'markdown') insertMarkdownAtCursor(link);
        else if (richRef.current) {
          richRef.current.focus();
          document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(file.name)}</a>`);
          setContent(htmlToMarkdown(richRef.current.innerHTML));
        }
        setMessage('视频已直传 R2，媒体元数据已登记');
      } else {
        if (mode === 'markdown') {
          insertMarkdownAtCursor(`![${alt.replace(/([\[\]])/g, '\\$1')}](${url})`);
        } else if (richRef.current) {
          richRef.current.focus();
          document.execCommand('insertHTML', false, `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`);
          setContent(htmlToMarkdown(richRef.current.innerHTML));
        }
        setMessage('图片已直传 R2，并插入文章');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '媒体上传失败', 'error');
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

    setMessage(`已修正 ${result.fixedCount} 处标题层级或编号，仍有 ${remaining.length} 项需要处理；文章尚未提交。`, 'error');
  }

  async function save(nextStatus: 'draft' | 'published' = 'draft') {
    if (!title.trim() || !slug.trim()) {
      setMessage('请先填写文章标题和 Slug', 'error');
      return;
    }
    if (/[：:]/.test(title)) {
      setMessage('文章标题请勿使用冒号（：或 :），请改用空格或破折号。', 'error');
      return;
    }
    const finalContent = mode === 'rich' && richRef.current ? htmlToMarkdown(richRef.current.innerHTML) : content;
    const finalIssues = nextStatus === 'published' ? validateArticleNumbering(finalContent) : [];
    if (finalIssues.length > 0) {
      setContent(finalContent);
      setMessage('发布前复检发现 ' + finalIssues.length + ' 项标题层级或编号问题，请修正后再发布。', 'error');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const saveUrl = initial.id ? `/api/admin/articles/${initial.id}` : '/api/admin/articles';
      const requestId = crypto.randomUUID();
      const tag_names = tagText.split(/[,，]/).map(name => name.trim().replace(/^#+/, '').trim()).filter(Boolean);
      const saveBody = JSON.stringify({ title, slug, excerpt, cover_url: coverUrl, category_id: categoryId || null, tag_names, seo_title: seoTitle.trim() || null, seo_description: seoDescription.trim() || null, content_markdown: finalContent, status: nextStatus, ...(initial.id ? { github_blob_sha: githubBlobSha, request_id: requestId } : {}) });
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
      setStatus(isArchived ? 'archived' : nextStatus);
      try { localStorage.removeItem(draftKey); } catch {}
      setInitialSnapshot(JSON.stringify({ title, slug, excerpt, content: finalContent, categoryId, tagText, seoTitle, seoDescription, coverUrl }));
      if (typeof result.github_blob_sha === 'string') setGithubBlobSha(result.github_blob_sha);
      setMessage(isArchived ? '归档文章已保存，仍保持归档状态' : nextStatus === 'published' ? '文章已发布' : '草稿已保存');
      if (!initial.id && result.id) router.replace(`/admin/articles/${result.id}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存失败', 'error');
    } finally {
      setBusy(false);
    }
  }


  function clearDraft() {
    const confirmed = window.confirm(initial.id
      ? '清空本地未保存的修改，恢复到文章上次保存的内容？文章本身不会被删除。'
      : '清空当前草稿的全部内容？标题、正文等所有字段都会回到空白，本地自动保存也会一并清除。');
    if (!confirmed) return;
    try { localStorage.removeItem(draftKey); } catch {}
    const saved = JSON.parse(initialSnapshot) as Record<string, unknown>;
    const text = (key: string) => typeof saved[key] === 'string' ? saved[key] as string : '';
    setTitle(text('title')); setSlug(text('slug')); setExcerpt(text('excerpt'));
    setContent(text('content')); setCategoryId(text('categoryId')); setTagText(text('tagText'));
    setSeoTitle(text('seoTitle')); setSeoDescription(text('seoDescription'));
    setCoverUrl(typeof saved.coverUrl === 'string' ? saved.coverUrl : null);
    slugTouchedRef.current = Boolean(initial.id);
    savedRangeRef.current = null;
    if (richRef.current) richRef.current.innerHTML = '';
    setEditorRevision(value => value + 1);
    setMessage('草稿已清空');
  }

  useEffect(() => { saveRef.current = save; });

  if (isTrashed) {
    return <div className="space-y-4"><p className="text-sm" role="alert" style={{ color: 'var(--danger)' }}>这篇文章在回收站中，请先在文章列表恢复后再编辑。</p><Link className="admin-nav-link" href="/admin/articles">返回文章列表</Link></div>;
  }

  return <div className="space-y-5">
    <div className="grid gap-4 md:grid-cols-2">
      <label className="block text-sm">文章标题
        <input value={title} onChange={event => {
          setTitle(event.target.value);
          if (!initial.id && !slugTouchedRef.current) setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `article-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
        }} maxLength={160} className="admin-input mt-2" placeholder="输入文章标题" />
        <span className="mt-1 block text-xs" style={{ color: 'var(--text-tertiary)' }}>标题请勿使用中文或英文冒号，可用空格或破折号分隔。</span>
      </label>
      <label className="block text-sm">URL Slug
        <input value={slug} onChange={event => { slugTouchedRef.current = true; setSlug(event.target.value); }} className="admin-input mt-2" placeholder="my-first-post" />
        <span className="mt-1 block text-xs" style={{ color: 'var(--text-tertiary)' }}>仅使用小写英文字母、数字和连字符</span>
      </label>
    </div>

    <label className="block text-sm">文章摘要
      <textarea value={excerpt} onChange={event => setExcerpt(event.target.value)} maxLength={300} rows={2} className="admin-input mt-2" placeholder="简要介绍这篇文章" />
    </label>

    {isArchived && <p className="text-sm" role="status" style={{ color: 'var(--text-secondary)' }}>当前状态：已归档。保存只更新内容，不会重新发布。</p>}

    <div className="grid gap-4 md:grid-cols-2">
      <label className="block text-sm">文章分类
        <select value={categoryId} onChange={event => setCategoryId(event.target.value)} className="admin-input mt-2">
          <option value="">未分类</option>
          {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">文章标签
        <input value={tagText} onChange={event => setTagText(event.target.value)} className="admin-input mt-2" placeholder="用逗号分隔，最多10个" />
      </label>
    </div>
    {allTags.length > 0 && (
      <div className="flex flex-wrap gap-2" aria-label="已有标签">
        {allTags.map(tag => {
          const selected = tagText.split(/[,，]/).map(name => name.trim()).includes(tag.name);
          return <button key={tag.id} type="button" className={`admin-tab ${selected ? 'active' : ''}`} onClick={() => {
            const names = tagText.split(/[,，]/).map(name => name.trim()).filter(Boolean);
            setTagText((selected ? names.filter(name => name !== tag.name) : [...names, tag.name]).join('，'));
          }}>{tag.name}</button>;
        })}
      </div>
    )}

    <div className="grid gap-4 md:grid-cols-2">
      <label className="block text-sm">SEO 标题
        <input value={seoTitle} onChange={event => setSeoTitle(event.target.value)} maxLength={160} className="admin-input mt-2" placeholder="留空则使用文章标题" />
      </label>
      <label className="block text-sm">SEO 描述
        <input value={seoDescription} onChange={event => setSeoDescription(event.target.value)} maxLength={300} className="admin-input mt-2" placeholder="留空则使用文章摘要" />
      </label>
    </div>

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
        <button type="button" className={`admin-tab ${mode === 'rich' ? 'active' : ''}`} onClick={() => switchMode('rich')}>富文本</button>
        <button type="button" className={`admin-tab ${mode === 'markdown' ? 'active' : ''}`} onClick={() => switchMode('markdown')}>Markdown</button>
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
      mode === 'markdown' ? <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap gap-1 border-b p-2" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => wrapMarkdown('**', '**', '加粗文字')} title="加粗"><b>B</b></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => wrapMarkdown('*', '*', '斜体文字')} title="斜体"><i>I</i></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => wrapMarkdown('<u>', '</u>', '下划线文字')} title="下划线"><u>U</u></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => wrapMarkdown('~~', '~~', '删除线文字')} title="删除线"><s>S</s></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => applyMarkdownHeading(1)}>H1</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => applyMarkdownHeading(2)}>H2</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => applyMarkdownHeading(3)}>H3</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => { textareaRef.current?.focus(); document.execCommand('undo'); }}>撤销</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => { textareaRef.current?.focus(); document.execCommand('redo'); }}>重做</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={clearDraft}>清空</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => prefixMarkdownLines('quote')}>引用</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => prefixMarkdownLines('list')}>• 列表</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => prefixMarkdownLines('ordered')}>1. 编号</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={insertMarkdownLink}>链接</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={insertMarkdownTable}>表格</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={insertMarkdownCodeBlock}>代码块</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => insertMarkdownBlock('---', 3, 0)}>分隔线</button>
            <select className="admin-tool" aria-label="代码语言" value={codeLanguage} onChange={event => setCodeLanguage(event.target.value)}>
              <option value="bash">Bash</option>
              <option value="c">C</option>
              <option value="csharp">C#</option>
              <option value="cpp">C++</option>
              <option value="css">CSS</option>
              <option value="dart">Dart</option>
              <option value="diff">Diff</option>
              <option value="docker">Dockerfile</option>
              <option value="go">Go</option>
              <option value="graphql">GraphQL</option>
              <option value="html">HTML</option>
              <option value="http">HTTP</option>
              <option value="ini">INI</option>
              <option value="java">Java</option>
              <option value="javascript">JavaScript</option>
              <option value="json">JSON</option>
              <option value="jsx">JSX</option>
              <option value="kotlin">Kotlin</option>
              <option value="markdown">Markdown</option>
              <option value="nginx">Nginx</option>
              <option value="php">PHP</option>
              <option value="powershell">PowerShell</option>
              <option value="python">Python</option>
              <option value="ruby">Ruby</option>
              <option value="rust">Rust</option>
              <option value="scss">SCSS</option>
              <option value="sql">SQL</option>
              <option value="svelte">Svelte</option>
              <option value="swift">Swift</option>
              <option value="toml">TOML</option>
              <option value="tsx">TSX</option>
              <option value="typescript">TypeScript</option>
              <option value="vue">Vue</option>
              <option value="xml">XML</option>
              <option value="yaml">YAML</option>
              <option value="plaintext">纯文本</option>
            </select>
          </div>
          <textarea ref={textareaRef} value={content} onChange={event => setContent(event.target.value)} onKeyDown={event => {
              if (event.key === 'Tab') {
                event.preventDefault();
                const textarea = event.currentTarget;
                const start = textarea.selectionStart ?? content.length;
                const end = textarea.selectionEnd ?? start;
                setContent(content.slice(0, start) + '  ' + content.slice(end));
                requestAnimationFrame(() => textarea.setSelectionRange(start + 2, start + 2));
              }
            }} rows={22} className="admin-input admin-md-textarea font-mono text-sm leading-7" placeholder={'# 文章标题\n\n在这里编写 Markdown 内容…'} />
        </div> :
        <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap gap-1 border-b p-2" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('bold')} title="加粗"><b>B</b></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('italic')} title="斜体"><i>I</i></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('underline')} title="下划线"><u>U</u></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('strikeThrough')} title="删除线"><s>S</s></button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('formatBlock', 'H1')}>H1</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('formatBlock', 'H2')}>H2</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('formatBlock', 'H3')}>H3</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('undo')}>撤销</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('redo')}>重做</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={clearDraft}>清空</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('formatBlock', 'BLOCKQUOTE')}>引用</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('insertUnorderedList')}>• 列表</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('insertOrderedList')}>1. 编号</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => {
              const url = window.prompt('输入 https:// 链接地址');
              if (url && /^https?:\/\//i.test(url)) runFormat('createLink', url);
            }}>链接</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={insertTable}>表格</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={insertCodeBlock}>代码块</button>
            <button className="admin-tool" type="button" onMouseDown={event => event.preventDefault()} onClick={() => runFormat('insertHorizontalRule')}>分隔线</button>
            <select className="admin-tool" aria-label="代码语言" value={codeLanguage} onChange={event => setCodeLanguage(event.target.value)}>
              <option value="bash">Bash</option>
              <option value="c">C</option>
              <option value="csharp">C#</option>
              <option value="cpp">C++</option>
              <option value="css">CSS</option>
              <option value="dart">Dart</option>
              <option value="diff">Diff</option>
              <option value="docker">Dockerfile</option>
              <option value="go">Go</option>
              <option value="graphql">GraphQL</option>
              <option value="html">HTML</option>
              <option value="http">HTTP</option>
              <option value="ini">INI</option>
              <option value="java">Java</option>
              <option value="javascript">JavaScript</option>
              <option value="json">JSON</option>
              <option value="jsx">JSX</option>
              <option value="kotlin">Kotlin</option>
              <option value="markdown">Markdown</option>
              <option value="nginx">Nginx</option>
              <option value="php">PHP</option>
              <option value="powershell">PowerShell</option>
              <option value="python">Python</option>
              <option value="ruby">Ruby</option>
              <option value="rust">Rust</option>
              <option value="scss">SCSS</option>
              <option value="sql">SQL</option>
              <option value="svelte">Svelte</option>
              <option value="swift">Swift</option>
              <option value="toml">TOML</option>
              <option value="tsx">TSX</option>
              <option value="typescript">TypeScript</option>
              <option value="vue">Vue</option>
              <option value="xml">XML</option>
              <option value="yaml">YAML</option>
              <option value="plaintext">纯文本</option>
            </select>
          </div>
          <div ref={richRef} contentEditable suppressContentEditableWarning onInput={event => { saveSelection(); setContent(htmlToMarkdown(event.currentTarget.innerHTML)); }} onKeyUp={saveSelection} onMouseUp={saveSelection}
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
      <p className="text-sm" aria-live="polite" role={message.kind === 'error' ? 'alert' : undefined} style={{ color: message.kind === 'error' ? 'var(--danger)' : 'var(--text-secondary)' }}>{message.text || `${content.length.toLocaleString()} 字符 · 当前状态：${isArchived ? '已归档' : status === 'published' ? '已发布' : '草稿'}${dirty ? ' · 有未保存修改' : ''}`}</p>
      <div className="flex gap-2">
        <button type="button" disabled={busy || uploadBusy || coverUploading} onClick={() => void save('draft')} className="owenfx-btn owenfx-btn-ghost">{busy ? <><LoadingSpinner size={14} className="mr-1.5" />保存中…</> : isArchived ? '保存归档文章' : '保存草稿'}</button>
        <button type="button" disabled={busy || uploadBusy || coverUploading} onClick={() => numberingIssues.length > 0 ? repairAndRecheck() : void save('published')} className="owenfx-btn owenfx-btn-primary">{busy ? <><LoadingSpinner size={14} className="mr-1.5" />处理中…</> : numberingIssues.length > 0 ? '修正更新' : isArchived ? '保存归档文章' : status === 'published' ? '更新发布' : '发布文章'}</button>
      </div>
    </div>

    <style jsx>{`
      .admin-input{display:block;width:100%;border:1px solid var(--border-color);border-radius:10px;background:var(--bg-secondary);color:var(--text-primary);padding:11px 13px;outline:none}
      .admin-input:focus{border-color:var(--accent)}
      .admin-tab,.admin-tool{border:1px solid var(--border-color);border-radius:8px;padding:7px 12px;font-size:13px;color:var(--text-secondary)}
      .admin-tab.active{background:var(--accent-bg);border-color:var(--accent);color:var(--accent)}
      .admin-tool:hover{background:var(--bg-tertiary);color:var(--text-primary)}
      .admin-md-textarea{border:0;border-radius:0;resize:vertical}
      /* 所见即所得：移植主站 .article-content/.prose-block 正文样式，颜色走后台变量，深浅主题通用 */
      .admin-rich,.admin-preview{color:var(--text-primary);font-size:15px;line-height:1.9;overflow-wrap:anywhere}
      .admin-rich:empty:before{content:attr(data-placeholder);color:var(--text-tertiary)}
      .admin-preview{padding:24px;border:1px solid var(--border-color);border-radius:12px}
      .admin-rich :global(h1),.admin-preview :global(h1){font-size:1.8rem;font-weight:800;line-height:1.3;margin:1.4em 0 .6em}
      .admin-rich :global(h2),.admin-preview :global(h2){font-size:1.45rem;font-weight:750;line-height:1.4;margin:1.35em 0 .55em}
      .admin-rich :global(h3),.admin-preview :global(h3){font-size:1.2rem;font-weight:700;line-height:1.5;margin:1.2em 0 .5em}
      .admin-rich :global(h4),.admin-preview :global(h4){font-size:1.05rem;font-weight:700;line-height:1.5;margin:1.1em 0 .5em}
      .admin-rich :global(p),.admin-preview :global(p){margin:.75em 0}
      .admin-rich>:global(:first-child),.admin-preview :global(div)>:global(:first-child){margin-top:0}
      .admin-rich :global(strong),.admin-preview :global(strong){font-weight:700}
      .admin-rich :global(em),.admin-preview :global(em){font-style:italic}
      .admin-rich :global(u),.admin-preview :global(u){text-decoration:underline;text-underline-offset:3px}
      .admin-rich :global(s),.admin-preview :global(s),.admin-rich :global(del),.admin-preview :global(del){text-decoration:line-through}
      .admin-rich :global(a),.admin-preview :global(a){color:var(--accent);text-decoration:underline;text-underline-offset:3px}
      .admin-rich :global(ul),.admin-preview :global(ul),.admin-rich :global(ol),.admin-preview :global(ol){padding-left:1.5rem;list-style:revert;margin:.75em 0}
      .admin-rich :global(li),.admin-preview :global(li){margin:.35em 0}
      .admin-rich :global(.contains-task-list),.admin-preview :global(.contains-task-list){padding-left:0;list-style:none}
      .admin-rich :global(.task-list-item),.admin-preview :global(.task-list-item){list-style:none}
      .admin-preview :global(.task-list-item input[type="checkbox"]){margin-right:.5rem;accent-color:var(--accent);vertical-align:middle}
      .admin-rich :global(blockquote),.admin-preview :global(blockquote){position:relative;border:0;border-radius:0;padding:.15rem 0 .15rem .85rem;background:transparent;box-shadow:none;color:var(--text-secondary);line-height:1.85;margin:.75em 0}
      .admin-rich :global(blockquote)::before,.admin-preview :global(blockquote)::before{content:"";position:absolute;top:.15rem;bottom:.15rem;left:0;width:2px;background:linear-gradient(180deg,#ff5f6d,#ffc371,#f9f871,#63e6be,#22d3ee,#4dabf7,#9775fa,#ff5f6d);background-size:100% 300%;animation:admin-rainbow-line 6s linear infinite;box-shadow:0 0 7px rgba(151,117,250,.28);-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 238' preserveAspectRatio='none'%3E%3Cpath fill='white' d='M0 0 L2 18 L2 28 L0 10 Z M0 34 L2 52 L2 62 L0 44 Z M0 68 L2 86 L2 96 L0 78 Z M0 102 L2 120 L2 130 L0 112 Z M0 136 L2 154 L2 164 L0 146 Z M0 170 L2 188 L2 198 L0 180 Z M0 204 L2 222 L2 232 L0 214 Z'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 238' preserveAspectRatio='none'%3E%3Cpath fill='white' d='M0 0 L2 18 L2 28 L0 10 Z M0 34 L2 52 L2 62 L0 44 Z M0 68 L2 86 L2 96 L0 78 Z M0 102 L2 120 L2 130 L0 112 Z M0 136 L2 154 L2 164 L0 146 Z M0 170 L2 188 L2 198 L0 180 Z M0 204 L2 222 L2 232 L0 214 Z'/%3E%3C/svg%3E");-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
      @keyframes admin-rainbow-line{from{background-position:0 0}to{background-position:0 300%}}
      .admin-rich :global(pre),.admin-preview :global(pre){position:relative;overflow-x:auto;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-secondary);color:var(--text-primary);padding:1rem;margin:1em 0;font-size:13px;line-height:1.7;box-sizing:border-box;max-width:100%}
      .admin-rich :global(pre[data-language]),.admin-preview :global(pre[data-language]){padding-top:2.65rem}
      .admin-rich :global(pre[data-language="bash" i]),.admin-preview :global(pre[data-language="bash" i]){padding-top:2.25rem;padding-bottom:10px}
      .admin-rich :global(pre[data-language])::before,.admin-preview :global(pre[data-language])::before{content:attr(data-language);position:absolute;top:9px;left:13px;font-size:10px;line-height:1.2;letter-spacing:.04em;text-transform:uppercase;color:var(--text-tertiary);pointer-events:none}
      .admin-rich :global(code),.admin-preview :global(code){font-family:var(--font-geist-mono),ui-monospace,SFMono-Regular,Menlo,monospace;border-radius:5px;background:var(--bg-tertiary);padding:2px 5px;font-size:.9em}
      .admin-rich :global(pre code),.admin-preview :global(pre code){display:block;overflow-x:auto;background:transparent;color:inherit;padding:0 0 8px;border-radius:0;font-size:13px}
      .admin-preview :global(pre.shiki code span){color:var(--shiki-dark)}
      :global(.admin-theme-root[data-admin-theme="light"] .admin-preview pre.shiki code span){color:var(--shiki-light)}
      .admin-rich :global(hr),.admin-preview :global(hr){border:0;border-top:1px solid var(--border-color);margin:2em 0}
      .admin-rich :global(img),.admin-preview :global(img){display:block;width:auto;max-width:100%;max-height:min(75vh,900px);height:auto;object-fit:contain;border-radius:12px;margin:1rem auto}
      .admin-preview :global(.article-table-wrap){max-width:100%;overflow-x:auto}
      .admin-rich :global(table),.admin-preview :global(table){width:100%;border-collapse:collapse;min-width:520px;margin:1em 0}
      .admin-rich :global(th),.admin-preview :global(th),.admin-rich :global(td),.admin-preview :global(td){border:1px solid var(--border-color);padding:9px 12px;text-align:left}
    `}</style>
  </div>;
}
