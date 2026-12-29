import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin Dashboard | The Shop',
  description: 'Internal store management for orders, inventory, and products.',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen bg-slate-50 text-slate-900">{children}</div>;
}
