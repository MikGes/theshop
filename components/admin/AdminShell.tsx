'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  Boxes,
  PackagePlus,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { logoutAction } from '@/app/admin/actions/auth';

type AdminShellProps = {
  user: {
    username: string;
    displayName: string;
    role: string;
  };
  pendingOrdersCount: number;
  lowStockCount: number;
  children: React.ReactNode;
};

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/orders', label: 'Orders & Sales', icon: ShoppingBag, badgeKey: 'orders' as const },
  { href: '/admin/inventory', label: 'Inventory & Stock', icon: Boxes, badgeKey: 'stock' as const },
  { href: '/admin/products', label: 'Products', icon: PackagePlus },
];

function SidebarContent({
  pathname,
  user,
  pendingOrdersCount,
  lowStockCount,
  onNavigate,
}: {
  pathname: string;
  user: AdminShellProps['user'];
  pendingOrdersCount: number;
  lowStockCount: number;
  onNavigate: () => void;
}) {
  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderBadge = (key?: 'orders' | 'stock') => {
    if (key === 'orders' && pendingOrdersCount > 0) {
      return (
        <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
          {pendingOrdersCount}
        </span>
      );
    }
    if (key === 'stock' && lowStockCount > 0) {
      return (
        <span className="ml-auto rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
          {lowStockCount}
        </span>
      );
    }
    return null;
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Store className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-white">The Shop</p>
            <p className="text-[11px] font-medium text-indigo-300">Admin Console</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={onNavigate}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Management
        </p>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
              {renderBadge(item.badgeKey)}
            </Link>
          );
        })}

        <div className="pt-6">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Quick Actions
          </p>
          <Link
            href="/admin/orders/new"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ShoppingBag className="h-4 w-4 text-emerald-400" />
            Record Manual Order
          </Link>
          <Link
            href="/admin/products/new"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <PackagePlus className="h-4 w-4 text-sky-400" />
            Add New Product
          </Link>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ExternalLink className="h-4 w-4 text-slate-400" />
            View Storefront
          </Link>
        </div>
      </nav>

      {/* Signed-in User Footer */}
      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-800/70 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.username}</p>
            <p className="truncate text-[10px] text-slate-400">{user.displayName}</p>
          </div>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminShell({
  user,
  pendingOrdersCount,
  lowStockCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        <SidebarContent
          pathname={pathname}
          user={user}
          pendingOrdersCount={pendingOrdersCount}
          lowStockCount={lowStockCount}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex w-64 max-w-[85vw] flex-col shadow-2xl">
            <SidebarContent
              pathname={pathname}
              user={user}
              pendingOrdersCount={pendingOrdersCount}
              lowStockCount={lowStockCount}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden text-xs font-medium text-slate-500 sm:block">
              Full-Stack Store Operations · Prisma &amp; PostgreSQL
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/admin/orders/new"
              className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              + Manual Order
            </Link>
            <Link
              href="/admin/products/new"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              + Add Product
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
