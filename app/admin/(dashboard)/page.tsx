import Link from 'next/link';
import {
  TrendingUp,
  Clock,
  ShoppingBag,
  AlertTriangle,
  Package,
  Database,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatMoney } from '@/lib/constants';
import { MOCK_PRODUCTS } from '@/lib/api';
import { OrderStatusBadge, PaymentStatusBadge, SourceBadge } from '@/components/admin/StatusBadge';

export default async function AdminOverviewPage() {
  await requireAdmin();

  const [
    orders,
    recentOrders,
    inventoryItems,
    dbProductsCount,
    topSoldItems,
  ] = await Promise.all([
    prisma.order.findMany({
      select: {
        status: true,
        paymentStatus: true,
        totalAmount: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    }),
    prisma.inventoryItem.findMany({
      orderBy: { stockQuantity: 'asc' },
    }),
    prisma.product.count(),
    prisma.inventoryItem.findMany({
      where: { soldCount: { gt: 0 } },
      orderBy: { soldCount: 'desc' },
      take: 5,
    }),
  ]);

  const paidRevenue = orders
    .filter((o) => o.paymentStatus === 'PAID' && o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const pendingRevenue = orders
    .filter(
      (o) =>
        o.status !== 'CANCELLED' &&
        (o.paymentStatus === 'PENDING_VERIFICATION' ||
          o.paymentStatus === 'UNPAID' ||
          o.paymentStatus === 'PARTIALLY_PAID')
    )
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'
  ).length;

  const pendingPaymentsCount = orders.filter(
    (o) => o.paymentStatus === 'PENDING_VERIFICATION' && o.status !== 'CANCELLED'
  ).length;

  const totalUnitsSold = inventoryItems.reduce((sum, item) => sum + item.soldCount, 0);
  const lowStockItems = inventoryItems.filter(
    (item) => item.stockQuantity <= item.lowStockThreshold
  );
  const outOfStockCount = inventoryItems.filter((item) => item.stockQuantity === 0).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time snapshot of sales, payments, inventory health, and catalog products.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/orders"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            Manage Orders
          </Link>
          <Link
            href="/admin/inventory"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            Adjust Stock
          </Link>
          <Link
            href="/admin/products/new"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500"
          >
            + Add Product
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Paid Revenue
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(paidRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalUnitsSold.toLocaleString()} unit(s) sold &amp; deducted
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Awaiting Payment
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatMoney(pendingRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingPaymentsCount} receipt(s) pending verification
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Orders
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {activeOrdersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {orders.length} total order(s) all time
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Low Stock Alerts
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                lowStockItems.length > 0
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {lowStockItems.length > 0 ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {lowStockItems.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {outOfStockCount} completely out of stock
          </p>
        </div>
      </div>

      {/* Catalog Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/admin/products?tab=database"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Database Products: {dbProductsCount}
              </p>
              <p className="text-xs text-slate-500">
                Added in admin panel &amp; concatenated with API catalog
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </Link>

        <Link
          href="/admin/products?tab=api"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                API Catalog Products: {MOCK_PRODUCTS.length}
              </p>
              <p className="text-xs text-slate-500">
                Loaded from <code className="rounded bg-slate-100 px-1 py-0.5">lib/api.ts</code> with live DB stock ledger
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </Link>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Orders */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs xl:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Recent Orders</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              View all &rarr;
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <ShoppingBag className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No orders yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Storefront checkout submissions and manual admin orders will appear here.
              </p>
              <Link
                href="/admin/orders/new"
                className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                + Record First Order
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                        >
                          {order.orderCode}
                        </Link>
                        <p className="text-[11px] text-slate-400">
                          {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-slate-500">{order.customerPhone}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                        {formatMoney(Number(order.totalAmount), order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Side Column: Low Stock + Top Sellers */}
        <div className="space-y-6 xl:col-span-4">
          {/* Low Stock Alerts */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">Low Stock Items</h2>
              <Link
                href="/admin/inventory?filter=low"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
              >
                Restock &rarr;
              </Link>
            </div>
            {lowStockItems.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  All {inventoryItems.length} tracked products are above threshold.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockItems.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.productName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <SourceBadge source={item.source} />
                        <span className="text-[11px] text-slate-400">
                          Alert &le; {item.lowStockThreshold}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                        item.stockQuantity === 0
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.stockQuantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Top Selling */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">Top Selling Products</h2>
            </div>
            {topSoldItems.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                Sales counts populate automatically when orders are confirmed or marked paid.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {topSoldItems.map((item, idx) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-bold text-indigo-600">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-slate-400">{item.brand}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-emerald-700">
                      {item.soldCount} sold
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
