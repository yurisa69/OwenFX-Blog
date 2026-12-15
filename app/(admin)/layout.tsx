import type { Metadata } from 'next';
import { Caramel, Geist, Geist_Mono, Splash } from 'next/font/google';
import { cookies } from 'next/headers';
import './admin/admin.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const splash = Splash({ variable: '--font-splash', subsets: ['latin'], weight: '400', display: 'swap' });
const caramel = Caramel({ variable: '--font-caramel', subsets: ['latin'], weight: '400', display: 'swap' });


export const metadata: Metadata = {
  title: { default: 'OwenFX Studio — 后台管理', template: '%s · OwenFX Studio' },
  robots: { index: false, follow: false },
};

// Fallback for visitors who only have the theme in localStorage (no cookie
// yet): correct <html data-admin-theme> before first paint to avoid a flash.
// When the cookie exists the server already rendered the right theme.
const adminThemeInitScript = `(() => {
  try {
    const match = document.cookie.match(/(?:^|; )admin-theme=(dark|light)(?:;|$)/);
    if (match) return;
    const stored = localStorage.getItem('admin-theme');
    if (stored !== 'light' && stored !== 'dark') return;
    document.documentElement.setAttribute('data-admin-theme', stored);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', stored === 'light' ? '#f8fafc' : '#0b0f1a');
    document.cookie = 'admin-theme=' + stored + '; Path=/; Max-Age=31536000; SameSite=Lax';
  } catch {}
})();`;

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialTheme = cookieStore.get('admin-theme')?.value === 'light' ? 'light' : 'dark';
  const initialBackground = initialTheme === 'light' ? '#f8fafc' : '#0b0f1a';

  return (
    <html lang="zh-CN" data-admin-theme={initialTheme} style={{ overflowY: 'scroll', overflowX: 'hidden', scrollbarGutter: 'stable' }} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content={initialBackground} />
        <script dangerouslySetInnerHTML={{ __html: adminThemeInitScript }} />
      </head>
      <body>
        <div id="admin-css-root" className={`admin-css-scope ${geistSans.variable} ${geistMono.variable} ${splash.variable} ${caramel.variable}`}>
          <div id="admin-root" className="admin-theme-root min-h-screen antialiased">
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
