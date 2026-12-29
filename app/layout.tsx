import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/app/context/CartContext';
import SiteShell from '@/components/layout/SiteShell';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'The Shop | Authentic Essentials',
  description: 'Imported personal care and pantry items delivered fast.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <CartProvider>
          <SiteShell>{children}</SiteShell>
        </CartProvider>
      </body>
    </html>
  );
}