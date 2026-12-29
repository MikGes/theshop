import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import InventoryManager from '@/components/admin/InventoryManager';

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [inventoryItems, movements] = await Promise.all([
    prisma.inventoryItem.findMany({
      orderBy: [{ stockQuantity: 'asc' }, { productName: 'asc' }],
    }),
    prisma.stockMovement.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        inventoryItem: { select: { productName: true } },
        adminUser: { select: { username: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Inventory &amp; Stock Control
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manually increment, decrement, or override stock across both{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">lib/api.ts</code> and
          database products, with full movement audit logs.
        </p>
      </div>

      <InventoryManager
        initialFilter={params.filter}
        items={inventoryItems.map((i) => ({
          id: i.id,
          productId: i.productId,
          productSlug: i.productSlug,
          productName: i.productName,
          brand: i.brand,
          categorySlug: i.categorySlug,
          price: Number(i.price),
          currency: i.currency,
          imageUrl: i.imageUrl,
          source: i.source,
          stockQuantity: i.stockQuantity,
          lowStockThreshold: i.lowStockThreshold,
          inStock: i.inStock,
          soldCount: i.soldCount,
          updatedAt: i.updatedAt.toISOString(),
        }))}
        movements={movements.map((m) => ({
          id: m.id,
          inventoryItemId: m.inventoryItemId,
          productName: m.inventoryItem.productName,
          delta: m.delta,
          previousStock: m.previousStock,
          newStock: m.newStock,
          type: m.type,
          reason: m.reason,
          adminUsername: m.adminUser?.username ?? null,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
