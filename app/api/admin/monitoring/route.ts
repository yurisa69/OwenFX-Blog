import { NextResponse } from 'next/server';
export async function GET() {
  const sentryToken = process.env.SENTRY_AUTH_TOKEN;
  const vercelToken = process.env.VERCEL_API_TOKEN;
  const gscKey = process.env.GSC_SERVICE_ACCOUNT_JSON;
  const result: Record<string, unknown> = {
    sentry: sentryToken ? 'configured' : 'not_configured',
    speedInsights: vercelToken ? 'configured' : 'not_configured',
    searchConsole: gscKey ? 'configured' : 'not_configured',
  };
  if (sentryToken) {
    try {
      const r = await fetch('https://sentry.io/api/0/projects/owenfx/owenfx-blog/issues/?query=is:unresolved&limit=5', { headers: { Authorization: `Bearer ${sentryToken}` }, cache: 'no-store' });
      const data = await r.json();
      result.sentryIssues = Array.isArray(data) ? data.map((i: { title?: string; count?: string }) => ({ title: i.title, count: i.count })) : [];
    } catch { result.sentryIssues = []; }
  }
  return NextResponse.json(result);
}
