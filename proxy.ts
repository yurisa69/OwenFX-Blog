import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Keep Supabase session refresh on admin pages and API requests.
  // Public site pages render independently instead of waiting for a
  // global auth check before the first HTML response can be streamed.
  matcher: ['/admin/:path*', '/api/:path*'],
};
