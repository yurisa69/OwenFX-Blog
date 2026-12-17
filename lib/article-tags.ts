import type { SupabaseClient } from '@supabase/supabase-js';

export function tagSlug(name: string) {
  const ascii = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return ascii || name.trim();
}

export async function syncArticleTags(service: SupabaseClient, articleId: string, names: string[]) {
  const tagIds: string[] = [];
  for (const name of names) {
    const slug = tagSlug(name);
    const { data: existing, error: lookupError } = await service.from('tags')
      .select('id,name').eq('slug', slug).maybeSingle();
    if (lookupError) throw new Error(lookupError.message);
    if (existing) {
      if (existing.name !== name) {
        const { error } = await service.from('tags').update({ name, active: true }).eq('id', existing.id);
        if (error) throw new Error(error.message);
      }
      tagIds.push(existing.id);
    } else {
      const { data, error } = await service.from('tags')
        .insert({ name, slug, active: true }).select('id').single();
      if (error || !data) throw new Error(error?.message || '标签创建失败');
      tagIds.push(data.id);
    }
  }
  const { error: deleteError } = await service.from('article_tags').delete().eq('article_id', articleId);
  if (deleteError) throw new Error(deleteError.message);
  if (tagIds.length) {
    const { error } = await service.from('article_tags')
      .insert(tagIds.map(tag_id => ({ article_id: articleId, tag_id })));
    if (error) throw new Error(error.message);
  }
}
