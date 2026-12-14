import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import AuthCallback from '@/components/auth-callback';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'GrowthScript',
  description: 'AI-powered performance marketing strategist',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthCallback />
        {children}
      </body>
    </html>
  );
}