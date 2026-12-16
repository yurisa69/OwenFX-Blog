import * as Sentry from '@sentry/nextjs';
Sentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || 'https://2c7850f0bdefb11af159c429df6e669d@o4512612554440704.ingest.us.sentry.io/4512612573642752', tracesSampleRate: 0.1 });
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
