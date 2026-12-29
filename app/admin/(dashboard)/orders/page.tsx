import Link from 'next/link';
import { Plus, Search, ShoppingBag, ArrowUpRight } from 'lucide-react';
import { Prisma, OrderStatus, PaymentStatus } from '@prisma/client';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  ORDER_STATUS_META,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  PAYMENT_STATUS_OPTIONS,
  formatMoney,
  type PaymentMethodValue,
} from '@/lib/constants';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/StatusBadge';

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; payment?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim() || '';
  const statusFilter =
    params.status && ORDER_STATUS_OPTIONS.includes(params.status as OrderStatus)
      ? (params.status as OrderStatus)
      : undefined;
  const paymentFilter =
    params.payment && PAYMENT_STATUS_OPTIONS.includes(params.payment as PaymentStatus)
      ? (params.payment as PaymentStatus)
      : undefined;

  const where: Prisma.OrderWhereInput = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(paymentFilter ? { paymentStatus: paymentFilter } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: 'insensitive' } },
            { orderCode: { contains: q, mode: 'insensitive' } },
            { customerName: { contains: q, mode: 'insensitive' } },
            { customerPhone: { contains: q, mode: 'insensitive' } },
            { paymentReference: { contains: q, mode: 'insensitive' } },
            { telegramUser: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      items: {
        select: { quantity: true, productName: true },
      },
    },
  });

  const filteredRevenue = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Orders &amp; Sales Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify Telebirr/CBE receipts, update fulfillment status, and keep stock synced automatically.
          </p>
        </div>
        <Link
          href="/admin/orders/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Record Manual Order
        </Link>
      </div>

      {/* Filters Bar */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-12"
      >
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search order #, customer, phone, ref ID..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="md:col-span-3">
          <select
            name="status"
            defaultValue={statusFilter || ''}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Order Statuses</option>
            {ORDER_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_META[status].label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            name="payment"
            defaultValue={paymentFilter || ''}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Payment Statuses</option>
            {PAYMENT_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {PAYMENT_STATUS_META[status].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 md:col-span-1">
          <button
            type="submit"
            className="w-full cursor-pointer rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Filter
          </button>
        </div>
      </form>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-900">{orders.length}</strong> order(s)
          {(q || statusFilter || paymentFilter) && (
            <>
              {' · '}
              <Link href="/admin/orders" className="font-semibold text-indigo-600 hover:underline">
                Clear filters
              </Link>
            </>
          )}
        </span>
        <span>
          Active value:{' '}
          <strong className="font-mono text-slate-900">{formatMoney(filteredRevenue)}</strong>
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {orders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No matching orders found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your filters or record a manual phone/Telegram order.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Order</th>
                  <th className="px-5 py-3.5">Customer &amp; Delivery</th>
                  <th className="px-5 py-3.5">Items</th>
                  <th className="px-5 py-3.5">Order Status</th>
                  <th className="px-5 py-3.5">Payment</th>
                  <th className="px-5 py-3.5">Stock</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => {
                  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);
                  return (
                    <tr key={order.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4 align-top">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                        >
                          {order.orderCode}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {new Date(order.createdAt).toLocaleDateString('en-ET', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {order.source}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <p className="text-xs font-semibold text-slate-900">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-slate-500">{order.customerPhone}</p>
                        <p className="mt-0.5 max-w-[220px] truncate text-[11px] text-slate-400">
                          {order.freeDeliveryLocation || order.deliveryAddress}
                        </p>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <p className="text-xs font-semibold text-slate-800">{totalQty} unit(s)</p>
                        <p className="max-w-[180px] truncate text-[11px] text-slate-400">
                          {order.items.map((i) => i.productName).join(', ')}
                        </p>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-4 align-top">
                        <PaymentStatusBadge status={order.paymentStatus} />
                        {order.paymentMethod && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod as PaymentMethodValue] ||
                              order.paymentMethod}
                          </p>
                        )}
                        {order.paymentReference && (
                          <p className="font-mono text-[10px] text-slate-400">
                            Ref: {order.paymentReference}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            order.stockDeducted
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {order.stockDeducted ? 'Deducted' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right align-top font-mono text-xs font-bold tabular-nums text-slate-900">
                        {formatMoney(Number(order.totalAmount), order.currency)}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          Manage
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
