import 'server-only';
import { Prisma, StockMovementType } from '@prisma/client';

type TxClient = Prisma.TransactionClient;

export type StockSyncResult = {
  changed: boolean;
  warnings: string[];
  affectedItems: number;
};

/**
 * Deducts stock for every line item in an order that matches an InventoryItem.
 * Idempotent: returns early if order.stockDeducted is already true.
 */
export async function deductStockForOrderTx(
  tx: TxClient,
  orderId: string,
  adminUserId: string
): Promise<StockSyncResult> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    throw new Error('Order not found.');
  }

  if (order.stockDeducted) {
    return { changed: false, warnings: [], affectedItems: 0 };
  }

  const warnings: string[] = [];
  let affectedItems = 0;

  for (const item of order.items) {
    const inv =
      (item.productId
        ? await tx.inventoryItem.findUnique({ where: { productId: item.productId } })
        : null) ??
      (item.productSlug
        ? await tx.inventoryItem.findUnique({ where: { productSlug: item.productSlug } })
        : null) ??
      (await tx.inventoryItem.findFirst({
        where: { productName: { equals: item.productName, mode: 'insensitive' } },
      }));

    if (!inv) {
      warnings.push(`No inventory record matched "${item.productName}".`);
      continue;
    }

    const previousStock = inv.stockQuantity;
    const rawNext = previousStock - item.quantity;
    const newStock = Math.max(0, rawNext);

    if (rawNext < 0) {
      warnings.push(
        `"${inv.productName}" only had ${previousStock} in stock (ordered ${item.quantity}); clamped to 0.`
      );
    } else if (newStock <= inv.lowStockThreshold) {
      warnings.push(
        `"${inv.productName}" is now low on stock (${newStock} remaining).`
      );
    }

    await tx.inventoryItem.update({
      where: { id: inv.id },
      data: {
        stockQuantity: newStock,
        inStock: newStock > 0,
        soldCount: { increment: item.quantity },
      },
    });

    if (inv.source === 'DATABASE') {
      await tx.product.updateMany({
        where: { id: inv.productId },
        data: {
          stockQuantity: newStock,
          inStock: newStock > 0,
        },
      });
    }

    await tx.stockMovement.create({
      data: {
        inventoryItemId: inv.id,
        delta: newStock - previousStock,
        previousStock,
        newStock,
        type: StockMovementType.SALE,
        reason: `Order ${order.orderCode} (${item.quantity} unit${item.quantity === 1 ? '' : 's'})`,
        orderId: order.id,
        adminUserId,
      },
    });

    affectedItems += 1;
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockDeducted: true },
  });

  await tx.orderActivityLog.create({
    data: {
      orderId: order.id,
      adminUserId,
      action: 'STOCK_DEDUCTED',
      details:
        affectedItems > 0
          ? `Deducted stock across ${affectedItems} inventory item(s).${warnings.length ? ` Warnings: ${warnings.join(' ')}` : ''}`
          : 'Marked stock deducted (no matching inventory items found).',
    },
  });

  return { changed: true, warnings, affectedItems };
}

/**
 * Restores stock for an order whose stock was previously deducted.
 * Idempotent: returns early if order.stockDeducted is already false.
 */
export async function restoreStockForOrderTx(
  tx: TxClient,
  orderId: string,
  adminUserId: string,
  reasonLabel = 'Order cancelled/refunded'
): Promise<StockSyncResult> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    throw new Error('Order not found.');
  }

  if (!order.stockDeducted) {
    return { changed: false, warnings: [], affectedItems: 0 };
  }

  const warnings: string[] = [];
  let affectedItems = 0;

  for (const item of order.items) {
    const inv =
      (item.productId
        ? await tx.inventoryItem.findUnique({ where: { productId: item.productId } })
        : null) ??
      (item.productSlug
        ? await tx.inventoryItem.findUnique({ where: { productSlug: item.productSlug } })
        : null) ??
      (await tx.inventoryItem.findFirst({
        where: { productName: { equals: item.productName, mode: 'insensitive' } },
      }));

    if (!inv) {
      warnings.push(`No inventory record matched "${item.productName}" to restore.`);
      continue;
    }

    const previousStock = inv.stockQuantity;
    const newStock = previousStock + item.quantity;
    const nextSoldCount = Math.max(0, inv.soldCount - item.quantity);

    await tx.inventoryItem.update({
      where: { id: inv.id },
      data: {
        stockQuantity: newStock,
        inStock: newStock > 0,
        soldCount: nextSoldCount,
      },
    });

    if (inv.source === 'DATABASE') {
      await tx.product.updateMany({
        where: { id: inv.productId },
        data: {
          stockQuantity: newStock,
          inStock: newStock > 0,
        },
      });
    }

    await tx.stockMovement.create({
      data: {
        inventoryItemId: inv.id,
        delta: item.quantity,
        previousStock,
        newStock,
        type: StockMovementType.CANCEL_RESTORE,
        reason: `${reasonLabel} — Order ${order.orderCode}`,
        orderId: order.id,
        adminUserId,
      },
    });

    affectedItems += 1;
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockDeducted: false },
  });

  await tx.orderActivityLog.create({
    data: {
      orderId: order.id,
      adminUserId,
      action: 'STOCK_RESTORED',
      details: `Restored stock across ${affectedItems} inventory item(s). Reason: ${reasonLabel}.`,
    },
  });

  return { changed: true, warnings, affectedItems };
}
