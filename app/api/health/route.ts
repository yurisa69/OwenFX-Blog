import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
export async function GET(){try{const supabase=await createClient();const {error}=await supabase.from('articles').select('id').limit(1);return NextResponse.json({ok:!error,supabase:error?'异常':'正常',time:new Date().toISOString()});}catch{return NextResponse.json({ok:false,supabase:'异常',time:new Date().toISOString()},{status:503});}}
