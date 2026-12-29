'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Link as LinkIcon,
  Star,
  Save,
} from 'lucide-react';
import type { ProductImage, ProductSpecification } from '@/types/ecommerce';
import {
  CURRENCY_OPTIONS,
  KNOWN_CATEGORIES,
  KNOWN_SUBCATEGORIES,
  slugify,
} from '@/lib/constants';
import { createProductAction, updateProductAction } from '@/app/admin/actions/products';

export type ProductFormInitialValues = {
  id?: string;
  slug: string;
  gtin: string;
  name: string;
  brand: string;
  categorySlug: string;
  subCategorySlug: string;
  description: string;
  price: string;
  currency: string;
  images: ProductImage[];
  inStock: boolean;
  stockQuantity: string;
  lowStockThreshold: string;
  ratingAverage: string;
  reviewCount: string;
  specifications: ProductSpecification[];
};

const EMPTY_INITIAL: ProductFormInitialValues = {
  slug: '',
  gtin: '',
  name: '',
  brand: '',
  categorySlug: 'personal-care',
  subCategorySlug: '',
  description: '',
  price: '',
  currency: 'BIRR',
  images: [{ url: '', altText: '', isPrimary: true }],
  inStock: true,
  stockQuantity: '10',
  lowStockThreshold: '5',
  ratingAverage: '0',
  reviewCount: '0',
  specifications: [{ label: '', value: '' }],
};

export default function ProductForm({
  initialValues,
  mode,
}: {
  initialValues?: ProductFormInitialValues;
  mode: 'create' | 'edit';
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const init = initialValues ?? EMPTY_INITIAL;

  const [name, setName] = useState(init.name);
  const [slug, setSlug] = useState(init.slug);
  const [autoSlug, setAutoSlug] = useState(mode === 'create' && !init.slug);
  const [gtin, setGtin] = useState(init.gtin);
  const [brand, setBrand] = useState(init.brand);
  const [categorySlug, setCategorySlug] = useState(init.categorySlug);
  const [subCategorySlug, setSubCategorySlug] = useState(init.subCategorySlug);
  const [description, setDescription] = useState(init.description);
  const [price, setPrice] = useState(init.price);
  const [currency, setCurrency] = useState(init.currency || 'BIRR');
  const [stockQuantity, setStockQuantity] = useState(init.stockQuantity);
  const [lowStockThreshold, setLowStockThreshold] = useState(init.lowStockThreshold);
  const [inStock, setInStock] = useState(init.inStock);
  const [ratingAverage, setRatingAverage] = useState(init.ratingAverage);
  const [reviewCount, setReviewCount] = useState(init.reviewCount);

  const [images, setImages] = useState<ProductImage[]>(
    init.images.length > 0 ? init.images : [{ url: '', altText: '', isPrimary: true }]
  );
  const [specifications, setSpecifications] = useState<ProductSpecification[]>(
    init.specifications.length > 0 ? init.specifications : [{ label: '', value: '' }]
  );

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleNameChange = (val: string) => {
    setName(val);
    if (autoSlug) {
      setSlug(slugify(val));
    }
  };

  const updateImage = (idx: number, patch: Partial<ProductImage>) => {
    setImages((prev) =>
      prev.map((img, i) => {
        if (patch.isPrimary) {
          return { ...img, isPrimary: i === idx };
        }
        return i === idx ? { ...img, ...patch } : img;
      })
    );
  };

  const addImageRow = () => {
    setImages((prev) => [...prev, { url: '', altText: '', isPrimary: prev.length === 0 }]);
  };

  const removeImageRow = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) return [{ url: '', altText: '', isPrimary: true }];
      if (!next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const addSpecRow = () => {
    setSpecifications((prev) => [...prev, { label: '', value: '' }]);
  };

  const removeSpecRow = (idx: number) => {
    setSpecifications((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanImages = images
      .filter((img) => img.url.trim().length > 0)
      .map((img) => ({
        url: img.url.trim(),
        altText: img.altText.trim() || name.trim() || 'Product image',
        isPrimary: Boolean(img.isPrimary),
      }));

    const cleanSpecs = specifications
      .filter((s) => s.label.trim().length > 0 && s.value.trim().length > 0)
      .map((s) => ({
        label: s.label.trim(),
        value: s.value.trim(),
      }));

    const payload = {
      slug: slug.trim().toLowerCase(),
      gtin: gtin.trim(),
      name: name.trim(),
      brand: brand.trim(),
      categorySlug: categorySlug.trim().toLowerCase(),
      subCategorySlug: subCategorySlug.trim().toLowerCase(),
      description: description.trim(),
      price: Number(price),
      currency: currency.trim() || 'BIRR',
      images: cleanImages,
      inStock: Number(stockQuantity) > 0 ? inStock : false,
      stockQuantity: Number(stockQuantity) || 0,
      lowStockThreshold: Number(lowStockThreshold) || 5,
      ratingAverage: Number(ratingAverage) || 0,
      reviewCount: Number(reviewCount) || 0,
      specifications: cleanSpecs,
    };

    startTransition(async () => {
      const res =
        mode === 'edit' && init.id
          ? await updateProductAction(init.id, payload)
          : await createProductAction(payload);

      if (res.success) {
        setFeedback({ type: 'success', text: res.message || 'Product saved.' });
        if (mode === 'create') {
          router.push('/admin/products');
        }
        router.refresh();
      } else {
        setFeedback({ type: 'error', text: res.error || 'Please check form fields.' });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Main Form Columns */}
      <div className="space-y-6 xl:col-span-8">
        {feedback && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
        )}

        {/* Core Product Fields (from types/ecommerce.ts) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
            Basic Information
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. CeraVe Hydrating Facial Cleanser"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-600">URL Slug *</label>
                {mode === 'create' && (
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={autoSlug}
                      onChange={(e) => setAutoSlug(e.target.checked)}
                    />
                    Auto-generate
                  </label>
                )}
              </div>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setAutoSlug(false);
                  setSlug(e.target.value);
                }}
                placeholder="cerave-hydrating-facial-cleanser"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Brand *</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. CeraVe, Dove, Kirkland Signature"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Category Slug *
              </label>
              <input
                list="known-categories"
                required
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                placeholder="personal-care"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <datalist id="known-categories">
                {KNOWN_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Sub-Category Slug *
              </label>
              <input
                list="known-subcategories"
                required
                value={subCategorySlug}
                onChange={(e) => setSubCategorySlug(e.target.value)}
                placeholder="skin-care"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <datalist id="known-subcategories">
                {KNOWN_SUBCATEGORIES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                GTIN / Barcode (Optional)
              </label>
              <input
                type="text"
                value={gtin}
                onChange={(e) => setGtin(e.target.value)}
                placeholder="e.g. 096619284218"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Description *
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe key features, ingredients, usage, or pack details..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </section>

        {/* Image URLs Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <LinkIcon className="h-4 w-4 text-indigo-600" />
                Product Image URLs *
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Paste external image URLs (`https://...`) or local `/products/...` paths. No file upload needed.
              </p>
            </div>
            <button
              type="button"
              onClick={addImageRow}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add URL
            </button>
          </div>

          <div className="space-y-3">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-start"
              >
                {/* Live URL Preview */}
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                  {img.url.trim() ? (
                    <img
                      src={img.url.trim()}
                      alt={img.altText || 'Preview'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-medium text-slate-400">Preview</span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="text"
                    required={idx === 0}
                    value={img.url}
                    onChange={(e) => updateImage(idx, { url: e.target.value })}
                    placeholder="https://example.com/product-image.jpg or /products/item.jpg"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={img.altText}
                      onChange={(e) => updateImage(idx, { altText: e.target.value })}
                      placeholder="Alt text (defaults to product name)"
                      className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => updateImage(idx, { isPrimary: true })}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        img.isPrimary
                          ? 'bg-amber-100 text-amber-800'
                          : 'border border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${img.isPrimary ? 'fill-amber-500 text-amber-500' : ''}`} />
                      {img.isPrimary ? 'Primary' : 'Set Primary'}
                    </button>
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeImageRow(idx)}
                        className="cursor-pointer rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                        aria-label="Remove image"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Specifications */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Specifications</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Key/value pairs matching <code className="rounded bg-slate-100 px-1">ProductSpecification</code> (e.g. Weight, Count, Volume).
              </p>
            </div>
            <button
              type="button"
              onClick={addSpecRow}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Spec
            </button>
          </div>
          <div className="space-y-2.5">
            {specifications.map((spec, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={spec.label}
                  onChange={(e) =>
                    setSpecifications((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                    )
                  }
                  placeholder="Label (e.g. Weight)"
                  className="w-1/3 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={spec.value}
                  onChange={(e) =>
                    setSpecifications((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row))
                    )
                  }
                  placeholder="Value (e.g. 500 ml)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeSpecRow(idx)}
                  className="cursor-pointer rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                  aria-label="Remove spec"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Side Column: Pricing, Stock, Ratings & Save */}
      <div className="space-y-6 xl:col-span-4">
        <div className="sticky top-24 space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
              Pricing &amp; Inventory
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Price *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Low Stock Alert
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                <span>Available / In Stock</span>
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
              Ratings Metadata
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Rating Avg (0–5)
                </label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={ratingAverage}
                  onChange={(e) => setRatingAverage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Review Count
                </label>
                <input
                  type="number"
                  min="0"
                  value={reviewCount}
                  onChange={(e) => setReviewCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
          </section>

          <button
            type="submit"
            disabled={isPending}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {mode === 'edit' ? 'Save Product Changes' : 'Add Product to Database'}
          </button>

          <p className="text-center text-[11px] text-slate-400">
            Fields match <code className="rounded bg-slate-100 px-1">types/ecommerce.ts</code>. Also
            exposed via <code className="rounded bg-slate-100 px-1">GET /api/products</code> concatenated
            with <code className="rounded bg-slate-100 px-1">lib/api.ts</code>.
          </p>
        </div>
      </div>
    </form>
  );
}
