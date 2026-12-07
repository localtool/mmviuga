import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { TeamProvider } from '@/context/TeamContext';
import TopHeader from '@/components/TopHeader';
import BottomNav from '@/components/BottomNav';
import PinModal from '@/components/PinModal';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MMVIUGA | Motormania Ops',
  description: 'Internal shareholder attendance, shift roster, and leave tracker for Motormania.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#ffffff',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#F4F6F9] text-slate-900 selection:bg-blue-100`}>
        <TeamProvider>
          <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-[#F4F6F9] shadow-[0_0_40px_rgba(15,23,42,0.06)]">
            <TopHeader />
            <main className="flex-1 px-4 pt-4 pb-28">{children}</main>
            <BottomNav />
            <PinModal />
          </div>
        </TeamProvider>
      </body>
    </html>
  );
}