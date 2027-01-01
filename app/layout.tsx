import type { Metadata, Viewport } from 'next';
import { Google_Sans_Flex } from 'next/font/google';
import './globals.css';

const font = Google_Sans_Flex({ subsets: ['latin'], display: 'swap', adjustFontFallback: false });

export const metadata: Metadata = { title: 'Kirdar', description: 'Take a photo and become a character.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, colorScheme: 'dark light' };

// Runs before the first paint so the saved theme does not flash.
const theme = `try{var t=localStorage.theme||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={font.className} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
        {children}
      </body>
    </html>
  );
}
