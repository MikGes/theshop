'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowDownCircle,
  ArrowUpCircle,
  Trash2,
  Save,
} from 'lucide-react';
import {
  ORDER_STATUS_META,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_META,
  PAYMENT_STATUS_OPTIONS,
  formatMoney,
  type OrderStatusValue,
  type PaymentMethodValue,
  type PaymentStatusValue,
} from '@/lib/constants';
import {
  updateOrderAction,
  toggleOrderStockAction,
  deleteOrderAction,
} from '@/app/admin/actions/orders';

type OrderDTO = {
  id: string;
  orderCode: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  currency: string;
  status: OrderStatusValue;
  paymentStatus: PaymentStatusValue;
  paymentMethod: PaymentMethodValue | null;
  paymentReference: string;
  stockDeducted: boolean;
  adminNotes: string;
};

export default function OrderDetailClient({ order }: { order: OrderDTO }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [status, setStatus] = useState<OrderStatusValue>(order.status);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusValue>(order.paymentStatus);
  const [paymentMethod, setPaymentMethod] = useState<string>(order.paymentMethod || '');
  const [paymentReference, setPaymentReference] = useState(order.paymentReference);
  const [discountAmount, setDiscountAmount] = useState(String(order.discountAmount));
  const [deliveryFee, setDeliveryFee] = useState(String(order.deliveryFee));
  const [adminNotes, setAdminNotes] = useState(order.adminNotes);
  const [autoManageStock, setAutoManageStock] = useState(true);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    warnings?: string[];
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);

  const calculatedTotal = Math.max(
    0,
    order.subtotal - (Number(discountAmount) || 0) + (Number(deliveryFee) || 0)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateOrderAction({
        orderId: order.id,
        status,
        paymentStatus,
        paymentMethod: paymentMethod || null,
        paymentReference,
        discountAmount: Number(discountAmount) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        adminNotes,
        autoManageStock,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          text: res.message || 'Order updated.',
          warnings: res.warnings,
        });
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'Could not update order.',
        });
      }
    });
  };

  const handleStockToggle = (direction: 'deduct' | 'restore') => {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleOrderStockAction(order.id, direction);
      if (res.success) {
        setFeedback({
          type: 'success',
          text: res.message || 'Stock updated.',
          warnings: res.warnings,
        });
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'Failed to update stock.',
        });
      }
    });
  };

  const handleDelete = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteOrderAction(order.id);
      if (res.success) {
        router.push('/admin/orders');
        router.refresh();
      } else {
        setFeedback({ type: 'error', text: res.error || 'Failed to delete order.' });
      }
    });
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              <p className="font-semibold">{feedback.text}</p>
              {feedback.warnings && feedback.warnings.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs text-amber-800">
                  {feedback.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fulfillment & Payment Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
          Update Order &amp; Payment Status
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Order Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatusValue)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {ORDER_STATUS_META[opt].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Payment Status
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatusValue)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {PAYMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {PAYMENT_STATUS_META[opt].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Not specified</option>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {PAYMENT_METHOD_LABELS[opt]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Transaction / Receipt Reference ID
            </label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. FT24319XXXX or Telebirr ID"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Discount ({order.currency === 'BIRR' ? 'ETB' : order.currency})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Delivery Fee ({order.currency === 'BIRR' ? 'ETB' : order.currency})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
          <span className="font-medium text-slate-600">Recalculated Total</span>
          <span className="font-mono text-base font-bold tabular-nums text-slate-900">
            {formatMoney(calculatedTotal, order.currency)}
          </span>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Internal Admin Notes
          </label>
          <textarea
            rows={3}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="Courier details, receipt verification notes, follow-up reminders..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-indigo-900">
          <input
            type="checkbox"
            checked={autoManageStock}
            onChange={(e) => setAutoManageStock(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            <strong>Automatic inventory sync:</strong> deduct stock once when order is confirmed or
            marked Paid, and restore stock automatically if Cancelled or Refunded.
          </span>
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Order Changes
        </button>
      </form>

      {/* Manual Stock Action Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Inventory Deduction Control</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Current state:{' '}
              <strong className={order.stockDeducted ? 'text-emerald-700' : 'text-amber-700'}>
                {order.stockDeducted
                  ? 'Stock has been deducted for this order'
                  : 'Stock has NOT been deducted yet'}
              </strong>
            </p>
          </div>
          {order.stockDeducted ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStockToggle('restore')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
            >
              <ArrowUpCircle className="h-4 w-4" />
              Restore Stock to Inventory
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStockToggle('deduct')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
            >
              <ArrowDownCircle className="h-4 w-4" />
              Deduct Stock Now
            </button>
          )}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-rose-900">Delete Order</h3>
            <p className="mt-0.5 text-xs text-rose-700">
              Permanently deletes {order.orderCode}. If stock was deducted, it will be restored automatically first.
            </p>
          </div>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Order
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDelete}
                className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                Confirm Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
