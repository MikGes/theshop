'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Loader2, AlertCircle, Search } from 'lucide-react';
import {
  ORDER_STATUS_META,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_META,
  PAYMENT_STATUS_OPTIONS,
  formatMoney,
} from '@/lib/constants';
import { createManualOrderAction } from '@/app/admin/actions/orders';

export type PickableProduct = {
  productId: string;
  productSlug: string;
  productName: string;
  brand: string;
  price: number;
  imageUrl: string | null;
  stockQuantity: number;
};

type OrderLine = {
  key: string;
  productId?: string;
  productSlug?: string;
  productName: string;
  brand?: string;
  imageUrl?: string;
  unitPrice: string;
  quantity: string;
};

export default function ManualOrderForm({ catalog }: { catalog: PickableProduct[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [source, setSource] = useState<'Manual Admin' | 'Telegram DM' | 'Phone Order' | 'Walk-In'>('Telegram DM');
  const [freeDeliveryLocation, setFreeDeliveryLocation] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [telegramUser, setTelegramUser] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [status, setStatus] = useState('CONFIRMED');
  const [paymentStatus, setPaymentStatus] = useState('PENDING_VERIFICATION');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [deductStockNow, setDeductStockNow] = useState(true);
  const [adminNotes, setAdminNotes] = useState('');

  const [items, setItems] = useState<OrderLine[]>([]);

  const filteredCatalog = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return catalog.slice(0, 8);
    return catalog
      .filter(
        (p) =>
          p.productName.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.productSlug.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [catalog, pickerSearch]);

  const addFromCatalog = (p: PickableProduct) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === p.productId);
      if (idx >= 0) {
        return prev.map((row, i) =>
          i === idx ? { ...row, quantity: String((Number(row.quantity) || 1) + 1) } : row
        );
      }
      return [
        ...prev,
        {
          key: `${p.productId}-${Date.now()}`,
          productId: p.productId,
          productSlug: p.productSlug,
          productName: p.productName,
          brand: p.brand,
          imageUrl: p.imageUrl || undefined,
          unitPrice: String(p.price),
          quantity: '1',
        },
      ];
    });
  };

  const addCustomLine = () => {
    setItems((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        productName: '',
        unitPrice: '0',
        quantity: '1',
      },
    ]);
  };

  const subtotal = items.reduce(
    (sum, row) => sum + (Number(row.unitPrice) || 0) * (Number(row.quantity) || 0),
    0
  );
  const total = Math.max(0, subtotal - (Number(discountAmount) || 0) + (Number(deliveryFee) || 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('Add at least one item to the order.');
      return;
    }

    startTransition(async () => {
      const res = await createManualOrderAction({
        customerName,
        customerPhone,
        source,
        freeDeliveryLocation,
        deliveryAddress,
        telegramUser,
        customerNotes,
        status,
        paymentStatus,
        paymentMethod: paymentMethod || null,
        paymentReference,
        discountAmount: Number(discountAmount) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        deductStockNow,
        adminNotes,
        items: items.map((i) => ({
          productId: i.productId,
          productSlug: i.productSlug,
          productName: i.productName,
          brand: i.brand,
          imageUrl: i.imageUrl,
          unitPrice: Number(i.unitPrice) || 0,
          quantity: Number(i.quantity) || 1,
        })),
      });

      if (res.success && res.data) {
        router.push(`/admin/orders/${res.data.orderId}`);
        router.refresh();
      } else {
        setError(res.error || 'Failed to create order.');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-6 xl:col-span-7">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Customer Info */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Customer &amp; Delivery
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Selamawit Tesfaye"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+251 9..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Order Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as typeof source)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Telegram DM">Telegram DM</option>
                <option value="Phone Order">Phone Order</option>
                <option value="Walk-In">Walk-In</option>
                <option value="Manual Admin">Manual Admin</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Telegram Username
              </label>
              <input
                type="text"
                value={telegramUser}
                onChange={(e) => setTelegramUser(e.target.value)}
                placeholder="@username"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Delivery Address *
              </label>
              <input
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Bole Atlas / landmark / pickup point"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Free Delivery Site (Optional)
              </label>
              <input
                type="text"
                value={freeDeliveryLocation}
                onChange={(e) => setFreeDeliveryLocation(e.target.value)}
                placeholder="e.g. BOLE, CMC, MEGENAGNA"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Customer Delivery Notes
              </label>
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Product Picker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Add Products from Inventory</h2>
            <button
              type="button"
              onClick={addCustomLine}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Custom Item
            </button>
          </div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Search product name or brand..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {filteredCatalog.map((p) => (
              <div
                key={p.productId}
                className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">{p.productName}</p>
                  <p className="text-[11px] text-slate-500">
                    {p.brand} · {formatMoney(p.price)} · Stock: {p.stockQuantity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addFromCatalog(p)}
                  className="shrink-0 cursor-pointer rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>

          {/* Selected Lines */}
          <div className="mt-5 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Order Items ({items.length})
            </p>
            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                No items selected yet.
              </p>
            ) : (
              items.map((row) => (
                <div
                  key={row.key}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                >
                  <input
                    type="text"
                    required
                    value={row.productName}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((i) =>
                          i.key === row.key ? { ...i, productName: e.target.value } : i
                        )
                      )
                    }
                    placeholder="Product name"
                    className="col-span-5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={row.unitPrice}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((i) =>
                          i.key === row.key ? { ...i, unitPrice: e.target.value } : i
                        )
                      )
                    }
                    aria-label="Unit price"
                    className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    min="1"
                    required
                    value={row.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((i) =>
                          i.key === row.key ? { ...i, quantity: e.target.value } : i
                        )
                      )
                    }
                    aria-label="Quantity"
                    className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((i) => i.key !== row.key))}
                    className="col-span-2 flex cursor-pointer justify-center rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Right Summary & Status */}
      <div className="xl:col-span-5">
        <div className="sticky top-24 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Order Status &amp; Payment
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                Payment Ref ID
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Discount (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Delivery Fee (ETB)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Admin Notes</label>
            <textarea
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-indigo-50/70 p-3 text-xs font-medium text-indigo-900">
            <input
              type="checkbox"
              checked={deductStockNow}
              onChange={(e) => setDeductStockNow(e.target.checked)}
              className="h-4 w-4 rounded border-indigo-300 text-indigo-600"
            />
            Deduct inventory stock immediately when saving
          </label>

          <div className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Order
          </button>
        </div>
      </div>
    </form>
  );
}
