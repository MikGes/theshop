import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import ManualOrderForm from '@/components/admin/ManualOrderForm';

export default async function NewManualOrderPage() {
  await requireAdmin();

  const inventory = await prisma.inventoryItem.findMany({
    orderBy: { productName: 'asc' },
    select: {
      productId: true,
      productSlug: true,
      productName: true,
      brand: true,
      price: true,
      imageUrl: true,
      stockQuantity: true,
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/orders"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Record Manual Order
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Log phone, walk-in, or Telegram DM orders directly into sales tracking and inventory.
        </p>
      </div>

      <ManualOrderForm
        catalog={inventory.map((i) => ({
          ...i,
          price: Number(i.price),
        }))}
      />
    </div>
  );
}
