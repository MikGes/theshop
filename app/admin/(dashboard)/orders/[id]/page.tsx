import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin, Phone, User, MessageCircle, Clock, FileText } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  formatMoney,
  type OrderStatusValue,
  type PaymentMethodValue,
  type PaymentStatusValue,
} from '@/lib/constants';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/StatusBadge';
import OrderDetailClient from '@/components/admin/OrderDetailClient';

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      activityLogs: {
        orderBy: { createdAt: 'desc' },
        include: {
          adminUser: { select: { username: true } },
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/admin/orders"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-black tracking-tight text-slate-900">
              {order.orderCode}
            </h1>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Placed on{' '}
            {new Date(order.createdAt).toLocaleString('en-ET', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}{' '}
            · Source: <strong className="text-slate-700">{order.source}</strong>
            {order.paidAt && (
              <>
                {' · '}Paid:{' '}
                <strong className="text-emerald-700">
                  {new Date(order.paidAt).toLocaleString('en-ET', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </strong>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Items, Customer, Timeline */}
        <div className="space-y-6 xl:col-span-6">
          {/* Customer Info */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
              Customer &amp; Delivery Details
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-[11px] font-medium text-slate-400">Customer Name</dt>
                  <dd className="font-semibold text-slate-900">{order.customerName}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-[11px] font-medium text-slate-400">Phone</dt>
                  <dd className="font-mono font-semibold text-slate-900">{order.customerPhone}</dd>
                </div>
              </div>
              {order.telegramUser && (
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="mt-0.5 h-4 w-4 text-sky-500" />
                  <div>
                    <dt className="text-[11px] font-medium text-slate-400">Telegram</dt>
                    <dd className="font-semibold text-sky-700">{order.telegramUser}</dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <dt className="text-[11px] font-medium text-slate-400">Delivery Address</dt>
                  <dd className="text-slate-800">{order.deliveryAddress}</dd>
                  {order.freeDeliveryLocation && (
                    <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Free Delivery Site: {order.freeDeliveryLocation}
                    </span>
                  )}
                </div>
              </div>
              {order.customerNotes && (
                <div className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <dt className="text-[11px] font-medium text-slate-400">Customer Notes</dt>
                    <dd className="text-slate-700">{order.customerNotes}</dd>
                  </div>
                </div>
              )}
            </dl>
          </section>

          {/* Items Ordered */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Items Ordered ({order.items.reduce((s, i) => s + i.quantity, 0)} unit(s))
              </h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400">
                        IMG
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.quantity} × {formatMoney(Number(item.unitPrice), order.currency)}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 font-mono text-xs font-bold tabular-nums text-slate-900">
                    {formatMoney(Number(item.lineTotal), order.currency)}
                  </p>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5 border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(Number(order.subtotal), order.currency)}
                </span>
              </div>
              {Number(order.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(Number(order.discountAmount), order.currency)}
                  </span>
                </div>
              )}
              {Number(order.deliveryFee) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span className="font-mono tabular-nums">
                    +{formatMoney(Number(order.deliveryFee), order.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(Number(order.totalAmount), order.currency)}
                </span>
              </div>
            </div>
          </section>

          {/* Activity Log */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-slate-400" />
              Order Activity Timeline
            </h2>
            {order.activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              <ol className="space-y-3">
                {order.activityLogs.map((log) => (
                  <li key={log.id} className="relative border-l-2 border-indigo-100 pl-4">
                    <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-indigo-500" />
                    <p className="text-xs font-semibold text-slate-800">{log.action.replace(/_/g, ' ')}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{log.details}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString('en-ET', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                      {log.adminUser?.username ? ` · by ${log.adminUser.username}` : ' · system'}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Right: Controls */}
        <div className="xl:col-span-6">
          <OrderDetailClient
            order={{
              id: order.id,
              orderCode: order.orderCode,
              subtotal: Number(order.subtotal),
              discountAmount: Number(order.discountAmount),
              deliveryFee: Number(order.deliveryFee),
              currency: order.currency,
              status: order.status as OrderStatusValue,
              paymentStatus: order.paymentStatus as PaymentStatusValue,
              paymentMethod: (order.paymentMethod as PaymentMethodValue | null) ?? null,
              paymentReference: order.paymentReference || '',
              stockDeducted: order.stockDeducted,
              adminNotes: order.adminNotes || '',
            }}
          />
        </div>
      </div>
    </div>
  );
}
