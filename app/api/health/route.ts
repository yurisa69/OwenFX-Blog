import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET() {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from('articles').select('id').limit(1);
    if (error) {
      return NextResponse.json(
        { ok: false, supabase: '异常', time: new Date().toISOString() },
        { status: 503, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { ok: true, supabase: '正常', time: new Date().toISOString() },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { ok: false, supabase: '异常', time: new Date().toISOString() },
      { status: 503, headers: NO_STORE },
    );
  }
}
