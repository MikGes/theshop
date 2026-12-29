import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import ProductForm from '@/components/admin/ProductForm';

export default async function NewProductPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/products"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Add New Product</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a product matching <code className="rounded bg-slate-100 px-1">types/ecommerce.ts</code>{' '}
          using direct image URLs.
        </p>
      </div>

      <ProductForm mode="create" />
    </div>
  );
}
