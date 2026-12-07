import { Suspense } from 'react';
import Carousel from '@/components/Carousel';
import HomeArticles from '@/components/HomeArticles';
import { formatChineseDate } from '@/lib/date';
import { createClient } from '@/lib/supabase/server';

function HomeArticlesFallback() {
  return (
    <section className="pb-14" aria-label="最新文章加载中" aria-busy="true">
      <div className="mb-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold md:text-xl">
          最新文章
          <span className="h-3 w-3 rounded-full" style={{ background: '#28c840' }} />
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="owenfx-card min-h-[172px] p-5"
            style={{ background: 'var(--bg-glass)' }}
          >
            <div className="mb-4 h-5 w-16 rounded-full" style={{ background: 'var(--bg-tertiary)' }} />
            <div className="mb-3 h-4 w-4/5 rounded" style={{ background: 'var(--bg-tertiary)' }} />
            <div className="mb-2 h-3 w-full rounded" style={{ background: 'var(--bg-tertiary)' }} />
            <div className="mb-5 h-3 w-2/3 rounded" style={{ background: 'var(--bg-tertiary)' }} />
            <div className="h-3 w-20 rounded" style={{ background: 'var(--bg-tertiary)' }} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="pt-6 md:pt-9">
      <Carousel />
      <Suspense fallback={<HomeArticlesFallback />}>
        <HomeArticles />
      </Suspense>
      <footer className="text-center py-8 text-sm border-t" style={{ color: 'var(--text-tertiary)', borderColor: 'var(--border-color)' }}>
        <p>OwenFX © {new Date().getFullYear()}</p>
      </footer>
    </div>
  );
}
