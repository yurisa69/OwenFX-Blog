import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { authorizeAdmin } from '@/lib/admin-api';
const KEYS = ['vercel_api_token','sentry_auth_token','gsc_service_account_json'] as const;
export async function GET() {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  try {
    const supabase = createServiceClient();
    const { data } = await supabase.from('monitoring_secrets').select('key');
    const configured = new Set((data ?? []).map((r: { key: string }) => r.key));
    return NextResponse.json({ vercel: configured.has('vercel_api_token'), sentry: configured.has('sentry_auth_token'), gsc: configured.has('gsc_service_account_json') });
  } catch { return NextResponse.json({ vercel: false, sentry: false, gsc: false }); }
}
export async function POST(request: Request) {
  const auth = await authorizeAdmin();
  if ('response' in auth) return auth.response;
  const body = await request.json().catch(() => ({}));
  const rows = KEYS.filter((k) => typeof body[k] === 'string' && body[k].trim()).map((k) => ({ key: k, value: body[k].trim(), updated_at: new Date().toISOString() }));
  if (!rows.length) return NextResponse.json({ ok: false, error: '没有可保存的密钥' }, { status: 400 });
  const supabase = createServiceClient();
  const { error } = await supabase.from('monitoring_secrets').upsert(rows);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, saved: rows.map((r) => r.key) });
}
