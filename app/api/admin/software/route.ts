import { NextResponse } from 'next/server';
import { authorizeAdmin } from '@/lib/admin-api';
import { ADMIN_PAGE_SIZE, adminPageRange, parseAdminPage } from '@/lib/admin-pagination';

const providers = ['uc', 'quark', 'baidu', 'thunder'];
const slugOk = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

const softwareStatuses = ['published', 'archived', 'trashed', 'draft'];

export async function GET(request: Request) {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const page = parseAdminPage(request);
  const { from, to } = adminPageRange(page);
  const requestedStatus = new URL(request.url).searchParams.get('status') || '';
  const status = softwareStatuses.includes(requestedStatus) ? requestedStatus : '';
  let query = auth.supabase.from('software')
    .select('id,title,slug,description,developer,version,file_size,platform,image_url,official_download_url,introduction_markdown,screenshots,status,archive_previous_status,trash_previous_status,deleted_at,software_download_links(id,provider,label,share_url,access_code)', { count: 'exact' })
    .order('updated_at', { ascending: false }).range(from, to);
  if (status) query = query.eq('status', status);
  const [{ data, error, count }, ...countResults] = await Promise.all([
    query,
    auth.supabase.from('software').select('*', { count: 'exact', head: true }),
    ...softwareStatuses.map(value => auth.supabase.from('software').select('*', { count: 'exact', head: true }).eq('status', value)),
  ]);
  if (error || countResults.some(result => result.error)) return NextResponse.json({ error: '软件列表读取失败，请确认数据库迁移已执行' }, { status: 500 });
  const counts: Record<string, number> = { all: countResults[0].count ?? 0 };
  softwareStatuses.forEach((value, index) => { counts[value] = countResults[index + 1].count ?? 0; });
  return NextResponse.json({ software: data ?? [], total: count ?? 0, page, pageSize: ADMIN_PAGE_SIZE, counts });
}

export async function POST(req: Request) {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: '请求数据无效' }, { status: 400 });
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!title || title.length > 180 || !slugOk(slug)) return NextResponse.json({ error: '请填写软件名称和有效的英文 slug' }, { status: 400 });
  const links = Array.isArray(body.links) ? body.links : [];
  if (links.length > 12 || links.some((link: any) => !providers.includes(link.provider) || !/^https:\/\//i.test(link.share_url || ''))) return NextResponse.json({ error: '网盘链接无效，最多 12 个且必须使用 HTTPS' }, { status: 400 });
  const official = typeof body.official_download_url === 'string' ? body.official_download_url.trim() : '';
  if (official && !/^https:\/\//i.test(official)) return NextResponse.json({ error: '官方下载地址必须使用 HTTPS' }, { status: 400 });
  const iconUrl = typeof body.image_url === 'string' ? body.image_url.trim() : '';
  if (iconUrl && (!/^https:\/\//i.test(iconUrl) || iconUrl.length > 2048)) return NextResponse.json({ error: '软件图标地址必须是有效的 HTTPS 地址' }, { status: 400 });
  const { data, error } = await auth.supabase.from('software').insert({
    title, slug, description: String(body.description || '').slice(0, 500),
    introduction_markdown: String(body.introduction_markdown || '').slice(0, 30000),
    screenshots: Array.isArray(body.screenshots) && body.screenshots.length <= 12 && body.screenshots.every((url: unknown) => typeof url === 'string' && /^https:\/\//i.test(url)) ? body.screenshots : [],
    developer: String(body.developer || '').slice(0, 160) || null,
    version: String(body.version || '').slice(0, 80) || null,
    file_size: String(body.file_size || '').slice(0, 80) || null,
    platform: String(body.platform || '').slice(0, 160) || null,
    image_url: iconUrl || null,
    official_download_url: official || null, download_url: official || null,
    status: 'draft',
  }).select('id').single();
  if (error) return NextResponse.json({ error: error.code === '23505' ? '软件 slug 已存在' : '创建软件失败，请检查数据库结构' }, { status: 400 });
  if (links.length) {
    const { error: linkError } = await auth.supabase.from('software_download_links').insert(links.map((link: any, index: number) => ({
      software_id: data.id, provider: link.provider, label: String(link.label || '网盘下载').slice(0, 80),
      share_url: link.share_url, access_code: String(link.access_code || '').slice(0, 32) || null, sort_order: index, active: true,
    })));
    if (linkError) { await auth.supabase.from('software').delete().eq('id', data.id); return NextResponse.json({ error: '网盘链接保存失败' }, { status: 400 }); }
  }
  return NextResponse.json({ id: data.id }, { status: 201 });
}
