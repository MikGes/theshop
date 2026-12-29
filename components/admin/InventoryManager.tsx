'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  Minus,
  RefreshCw,
  SlidersHorizontal,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { STOCK_MOVEMENT_LABELS, formatMoney } from '@/lib/constants';
import {
  adjustStockAction,
  syncApiCatalogInventoryAction,
  updateLowStockThresholdAction,
} from '@/app/admin/actions/inventory';
import { SourceBadge } from '@/components/admin/StatusBadge';

export type InventoryRowDTO = {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  brand: string;
  categorySlug: string;
  price: number;
  currency: string;
  imageUrl: string | null;
  source: string;
  stockQuantity: number;
  lowStockThreshold: number;
  inStock: boolean;
  soldCount: number;
  updatedAt: string;
};

export type MovementRowDTO = {
  id: string;
  inventoryItemId: string;
  productName: string;
  delta: number;
  previousStock: number;
  newStock: number;
  type: string;
  reason: string | null;
  adminUsername: string | null;
  createdAt: string;
};

export default function InventoryManager({
  items,
  movements,
  initialFilter = 'all',
}: {
  items: InventoryRowDTO[];
  movements: MovementRowDTO[];
  initialFilter?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<'stock' | 'history'>('stock');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'out' | 'in'>(
    initialFilter === 'low' || initialFilter === 'out' || initialFilter === 'in'
      ? initialFilter
      : 'all'
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | 'API_CATALOG' | 'DATABASE'>('all');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal state for custom stock adjustment
  const [selectedItem, setSelectedItem] = useState<InventoryRowDTO | null>(null);
  const [adjustMode, setAdjustMode] = useState<'increment' | 'decrement' | 'set'>('increment');
  const [adjustAmount, setAdjustAmount] = useState('10');
  const [adjustReason, setAdjustReason] = useState('');
  const [thresholdDraft, setThresholdDraft] = useState('5');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (statusFilter === 'out' && item.stockQuantity > 0) return false;
      if (statusFilter === 'low' && item.stockQuantity > item.lowStockThreshold) return false;
      if (statusFilter === 'in' && item.stockQuantity === 0) return false;
      if (!q) return true;
      return (
        item.productName.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.categorySlug.toLowerCase().includes(q) ||
        item.productSlug.toLowerCase().includes(q)
      );
    });
  }, [items, search, sourceFilter, statusFilter]);

  const handleQuickAdjust = (item: InventoryRowDTO, mode: 'increment' | 'decrement', amount = 1) => {
    setFeedback(null);
    setBusyId(item.id);
    startTransition(async () => {
      const res = await adjustStockAction({
        inventoryItemId: item.id,
        mode,
        amount,
        reason: mode === 'increment' ? `Quick restock (+${amount})` : `Quick deduction (-${amount})`,
      });
      setBusyId(null);
      if (res.success) {
        setFeedback({ type: 'success', text: `${item.productName}: ${res.message}` });
        router.refresh();
      } else {
        setFeedback({ type: 'error', text: res.error || 'Could not update stock.' });
      }
    });
  };

  const openAdjustModal = (item: InventoryRowDTO) => {
    setSelectedItem(item);
    setAdjustMode('increment');
    setAdjustAmount('10');
    setAdjustReason('');
    setThresholdDraft(String(item.lowStockThreshold));
  };

  const submitCustomAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await adjustStockAction({
        inventoryItemId: selectedItem.id,
        mode: adjustMode,
        amount: Number(adjustAmount) || 0,
        reason: adjustReason.trim(),
      });

      const parsedThreshold = Number(thresholdDraft);
      if (
        res.success &&
        Number.isInteger(parsedThreshold) &&
        parsedThreshold >= 0 &&
        parsedThreshold !== selectedItem.lowStockThreshold
      ) {
        await updateLowStockThresholdAction({
          inventoryItemId: selectedItem.id,
          lowStockThreshold: parsedThreshold,
        });
      }

      if (res.success) {
        setFeedback({ type: 'success', text: `${selectedItem.productName}: ${res.message}` });
        setSelectedItem(null);
        router.refresh();
      } else {
        setFeedback({ type: 'error', text: res.error || 'Adjustment failed.' });
      }
    });
  };

  const handleSyncCatalog = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await syncApiCatalogInventoryAction();
      if (res.success) {
        setFeedback({ type: 'success', text: res.message || 'Catalog synced.' });
        router.refresh();
      } else {
        setFeedback({ type: 'error', text: res.error || 'Sync failed.' });
      }
    });
  };

  const lowCount = items.filter((i) => i.stockQuantity > 0 && i.stockQuantity <= i.lowStockThreshold).length;
  const outCount = items.filter((i) => i.stockQuantity === 0).length;
  const totalUnits = items.reduce((s, i) => s + i.stockQuantity, 0);

  return (
    <div className="space-y-6">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Tracked SKUs
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{items.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Units On Hand
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {totalUnits.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
            Low Stock
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-800">{lowCount}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
            Out of Stock
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-rose-800">{outCount}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs + Sync */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'stock' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Stock Levels ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Movement Log ({movements.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleSyncCatalog}
          disabled={isPending}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`} />
          Sync API Catalog
        </button>
      </div>

      {tab === 'stock' ? (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, brand, category, or slug..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Stock Levels</option>
                <option value="low">Low Stock (&le; threshold)</option>
                <option value="out">Out of Stock (0)</option>
                <option value="in">In Stock (&gt; 0)</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Sources</option>
                <option value="API_CATALOG">API Catalog (lib/api.ts)</option>
                <option value="DATABASE">Database Products</option>
              </select>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Source</th>
                    <th className="px-4 py-3.5 text-right">Price</th>
                    <th className="px-4 py-3.5 text-center">Sold</th>
                    <th className="px-4 py-3.5 text-center">Stock</th>
                    <th className="px-5 py-3.5 text-right">Manual Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const isOut = item.stockQuantity === 0;
                    const isLow = !isOut && item.stockQuantity <= item.lowStockThreshold;
                    const itemBusy = busyId === item.id;
                    return (
                      <tr key={item.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.productName}
                                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400">
                                IMG
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="max-w-[260px] truncate text-xs font-semibold text-slate-900">
                                {item.productName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {item.brand} · <span className="capitalize">{item.categorySlug.replace('-', ' ')}</span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <SourceBadge source={item.source} />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700">
                          {formatMoney(item.price, item.currency)}
                        </td>
                        <td className="px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-slate-600">
                          {item.soldCount}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex min-w-[44px] justify-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                              isOut
                                ? 'bg-rose-100 text-rose-700'
                                : isLow
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {item.stockQuantity}
                          </span>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            min {item.lowStockThreshold}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={itemBusy || item.stockQuantity === 0}
                              onClick={() => handleQuickAdjust(item, 'decrement', 1)}
                              title="Decrement by 1"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={itemBusy}
                              onClick={() => handleQuickAdjust(item, 'increment', 1)}
                              title="Increment by 1"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(item)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              Adjust
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-xs text-slate-500">
                        No products match the current inventory filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Stock Movement History */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-center">Change</th>
                  <th className="px-4 py-3 text-center">Before &rarr; After</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-5 py-3">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id} className="text-xs">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                      {new Date(m.createdAt).toLocaleString('en-ET', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 font-semibold text-slate-900">
                      {m.productName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {STOCK_MOVEMENT_LABELS[m.type] || m.type}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-center font-mono font-bold tabular-nums ${
                        m.delta > 0
                          ? 'text-emerald-700'
                          : m.delta < 0
                            ? 'text-rose-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {m.delta > 0 ? `+${m.delta}` : m.delta}
                    </td>
                    <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600">
                      {m.previousStock} &rarr; <strong className="text-slate-900">{m.newStock}</strong>
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-3 text-slate-500">
                      {m.reason || '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-500">{m.adminUsername || 'system'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Custom Adjustment Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Adjust Stock</h3>
                <p className="mt-0.5 text-xs text-slate-500">{selectedItem.productName}</p>
                <p className="mt-1 text-xs font-semibold text-indigo-600">
                  Current stock: {selectedItem.stockQuantity} unit(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitCustomAdjust} className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'increment', label: '+ Restock' },
                    { id: 'decrement', label: '− Deduct' },
                    { id: 'set', label: '= Set Exact' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAdjustMode(opt.id)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                      adjustMode === opt.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {adjustMode === 'set' ? 'New Exact Quantity' : 'Quantity'}
                </label>
                <input
                  type="number"
                  min={adjustMode === 'set' ? 0 : 1}
                  required
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Reason / Note
                </label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. New shipment arrived, damaged item, physical count"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Low Stock Alert Threshold
                </label>
                <input
                  type="number"
                  min="0"
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
