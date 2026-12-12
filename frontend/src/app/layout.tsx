// src/app/layout.tsx
import type { Metadata } from 'next';
import ThemeProvider from '@/components/ui/ThemeProvider';
import { THEME_STORAGE_KEY } from '@/lib/designTokens';
import './globals.css';

export const metadata: Metadata = {
  title: 'WanderSync — Collaborative Travel Planning',
  description: 'Plan trips together, in real time.',
};

const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY
)};var p=localStorage.getItem(k);var m=(p==='light'||p==='dark'||p==='system')?p:'system';var d=m==='dark'||(m==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var s=d?'dark':'light';var r=document.documentElement;r.dataset.theme=s;r.dataset.themePreference=m;r.style.colorScheme=s;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
