import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeProductImages, normalizeProductSpecs } from '@/lib/catalog';
import ProductForm from '@/components/admin/ProductForm';

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [product, inv] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    prisma.inventoryItem.findUnique({
      where: { productId: id },
      select: { stockQuantity: true, lowStockThreshold: true, inStock: true },
    }),
  ]);

  if (!product) {
    notFound();
  }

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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Edit Product</h1>
        <p className="mt-1 font-mono text-xs text-slate-500">
          {product.name} · {product.slug}
        </p>
      </div>

      <ProductForm
        mode="edit"
        initialValues={{
          id: product.id,
          slug: product.slug,
          gtin: product.gtin || '',
          name: product.name,
          brand: product.brand,
          categorySlug: product.categorySlug,
          subCategorySlug: product.subCategorySlug,
          description: product.description,
          price: String(Number(product.price)),
          currency: product.currency,
          images: normalizeProductImages(product.images),
          inStock: inv ? inv.inStock : product.inStock,
          stockQuantity: String(inv ? inv.stockQuantity : product.stockQuantity),
          lowStockThreshold: String(inv?.lowStockThreshold ?? 5),
          ratingAverage: String(product.ratingAverage),
          reviewCount: String(product.reviewCount),
          specifications: normalizeProductSpecs(product.specifications),
        }}
      />
    </div>
  );
}
