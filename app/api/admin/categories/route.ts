import { NextResponse } from 'next/server';
import { authorizeContentEditor } from '@/lib/admin-api';

function byNameLength<T extends { name: string }>(a: T, b: T) {
  return Array.from(a.name).length - Array.from(b.name).length || a.name.localeCompare(b.name, 'zh-CN');
}

export async function GET() {
  const auth = await authorizeContentEditor();
  if ('response' in auth) return auth.response;
  const [{ data: categories, error: categoryError }, { data: tags, error: tagError }] = await Promise.all([
    auth.supabase.from('categories').select('id,name,slug').eq('kind', 'article').eq('active', true),
    auth.supabase.from('tags').select('id,name,slug').eq('active', true),
  ]);
  if (categoryError || tagError) return NextResponse.json({ error: '分类标签读取失败' }, { status: 500 });
  return NextResponse.json({
    categories: [...(categories ?? [])].sort(byNameLength),
    tags: [...(tags ?? [])].sort(byNameLength),
  });
}
