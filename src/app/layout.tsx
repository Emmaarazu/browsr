import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { AppShell } from '@/components/AppShell';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Browsr — AI-Powered Human-Supervised Browser',
  description:
    'Personal web environment powered by an intelligent agent that perceives, understands, and operates real websites through Playwright.',
  openGraph: {
    title: 'Browsr — AI-Powered Human-Supervised Browser',
    description:
      'Personal web environment powered by an intelligent agent that perceives, understands, and operates real websites through Playwright.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#090A0D',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}>
      <body className="bg-[#090A0D] text-[#F4F4F5] font-sans antialiased selection:bg-blue-500/30 selection:text-blue-200">
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
