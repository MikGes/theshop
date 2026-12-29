import Link from 'next/link';
import { Plus, Pencil, Database, Package, ArrowRight } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { MOCK_PRODUCTS } from '@/lib/api';
import { normalizeProductImages } from '@/lib/catalog';
import { formatMoney } from '@/lib/constants';
import { SourceBadge } from '@/components/admin/StatusBadge';
import DeleteProductButton from '@/components/admin/DeleteProductButton';

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const activeTab = params.tab === 'api' ? 'api' : 'database';

  const [dbProducts, inventoryItems] = await Promise.all([
    prisma.product.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.inventoryItem.findMany({
      select: { productId: true, stockQuantity: true, inStock: true },
    }),
  ]);

  const stockMap = new Map(inventoryItems.map((i) => [i.productId, i]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Products Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add new database products using the exact schema from{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">types/ecommerce.ts</code>{' '}
            with image URLs. Existing products remain sourced from{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">lib/api.ts</code>.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Add New Product
        </Link>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <Link
          href="/admin/products?tab=database"
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'database'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          Database Products ({dbProducts.length})
        </Link>
        <Link
          href="/admin/products?tab=api"
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'api'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          API Catalog ({MOCK_PRODUCTS.length})
        </Link>
      </div>

      {activeTab === 'database' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {dbProducts.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Database className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                No database products added yet
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Products you add here are saved in PostgreSQL using the{' '}
                <code className="rounded bg-slate-100 px-1">Product</code> type from{' '}
                <code className="rounded bg-slate-100 px-1">types/ecommerce.ts</code> and
                automatically concatenated with <code className="rounded bg-slate-100 px-1">lib/api.ts</code>{' '}
                in <code className="rounded bg-slate-100 px-1">GET /api/products</code>.
              </p>
              <Link
                href="/admin/products/new"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Add Your First Product
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5 text-right">Price</th>
                    <th className="px-4 py-3.5 text-center">Stock</th>
                    <th className="px-4 py-3.5">Source</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dbProducts.map((product) => {
                    const images = normalizeProductImages(product.images);
                    const primaryImg = images.find((i) => i.isPrimary)?.url || images[0]?.url;
                    const inv = stockMap.get(product.id);
                    const qty = inv ? inv.stockQuantity : product.stockQuantity;
                    return (
                      <tr key={product.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {primaryImg ? (
                              <img
                                src={primaryImg}
                                alt={product.name}
                                className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400">
                                IMG
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="max-w-[260px] truncate text-xs font-semibold text-slate-900">
                                {product.name}
                              </p>
                              <p className="font-mono text-[10px] text-slate-400">
                                {product.brand} · {product.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <p className="font-medium text-slate-800">{product.categorySlug}</p>
                          <p className="text-[11px] text-slate-400">{product.subCategorySlug}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {formatMoney(Number(product.price), product.currency)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                              qty === 0
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {qty}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <SourceBadge source="DATABASE" />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/admin/products/${product.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </Link>
                            <DeleteProductButton
                              productId={product.id}
                              productName={product.name}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
            <span>
              These <strong>{MOCK_PRODUCTS.length}</strong> products are read directly from{' '}
              <code className="rounded bg-white px-1.5 py-0.5">lib/api.ts</code>. Their live stock
              counts are managed in PostgreSQL.
            </span>
            <Link
              href="/admin/inventory"
              className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
            >
              Adjust Stock <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-center">Live Stock</th>
                    <th className="px-5 py-3">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MOCK_PRODUCTS.map((product) => {
                    const img =
                      product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url;
                    const inv = stockMap.get(product.id);
                    const qty = inv ? inv.stockQuantity : product.stockQuantity;
                    return (
                      <tr key={product.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={img || '/placeholder.jpg'}
                              alt={product.name}
                              className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="max-w-[260px] truncate text-xs font-semibold text-slate-900">
                                {product.name}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {product.brand} · {product.id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {product.categorySlug} /{' '}
                          <span className="text-slate-400">{product.subCategorySlug}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                          {formatMoney(product.price, product.currency)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs font-bold tabular-nums text-slate-900">
                          {qty}
                        </td>
                        <td className="px-5 py-3">
                          <SourceBadge source="API_CATALOG" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
