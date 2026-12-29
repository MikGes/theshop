import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  const [pendingOrdersCount, inventoryItems] = await Promise.all([
    prisma.order.count({
      where: {
        status: { in: ['PENDING', 'CONFIRMED', 'PROCESSING'] },
      },
    }),
    prisma.inventoryItem.findMany({
      select: { stockQuantity: true, lowStockThreshold: true },
    }),
  ]);

  const lowStockCount = inventoryItems.filter(
    (item) => item.stockQuantity <= item.lowStockThreshold
  ).length;

  return (
    <AdminShell
      user={{
        username: session.user.username,
        displayName: session.user.displayName,
        role: session.user.role,
      }}
      pendingOrdersCount={pendingOrdersCount}
      lowStockCount={lowStockCount}
    >
      {children}
    </AdminShell>
  );
}
