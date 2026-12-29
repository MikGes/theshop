'use server';

import { revalidatePath } from 'next/cache';
import { ProductSource, StockMovementType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdminForAction } from '@/lib/auth';
import { StockAdjustSchema, ThresholdUpdateSchema } from '@/lib/validators';
import { MOCK_PRODUCTS } from '@/lib/api';

export type InventoryActionResult = {
  success: boolean;
  message?: string;
  error?: string;
  newStock?: number;
};

export async function adjustStockAction(input: unknown): Promise<InventoryActionResult> {
  const session = await requireAdminForAction();
  const parsed = StockAdjustSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid stock adjustment.',
    };
  }

  const { inventoryItemId, mode, amount, reason, movementType } = parsed.data;

  if (mode !== 'set' && amount <= 0) {
    return {
      success: false,
      error: 'Adjustment quantity must be at least 1.',
    };
  }

  try {
    const newStock = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { id: inventoryItemId },
      });

      if (!item) {
        throw new Error('Inventory item not found.');
      }

      const previousStock = item.stockQuantity;
      let calculated = previousStock;

      if (mode === 'increment') calculated = previousStock + amount;
      else if (mode === 'decrement') calculated = previousStock - amount;
      else calculated = amount;

      if (calculated < 0) {
        throw new Error(`Cannot decrement below 0 (current stock: ${previousStock}).`);
      }

      const resolvedType: StockMovementType =
        movementType ||
        (mode === 'increment'
          ? StockMovementType.MANUAL_INCREMENT
          : mode === 'decrement'
            ? StockMovementType.MANUAL_DECREMENT
            : StockMovementType.MANUAL_SET);

      await tx.inventoryItem.update({
        where: { id: item.id },
        data: {
          stockQuantity: calculated,
          inStock: calculated > 0,
        },
      });

      if (item.source === ProductSource.DATABASE) {
        await tx.product.updateMany({
          where: { id: item.productId },
          data: {
            stockQuantity: calculated,
            inStock: calculated > 0,
          },
        });
      }

      await tx.stockMovement.create({
        data: {
          inventoryItemId: item.id,
          delta: calculated - previousStock,
          previousStock,
          newStock: calculated,
          type: resolvedType,
          reason:
            reason ||
            (mode === 'increment'
              ? `Manual restock (+${amount})`
              : mode === 'decrement'
                ? `Manual deduction (-${amount})`
                : `Stock set to ${calculated}`),
          adminUserId: session.user.id,
        },
      });

      return calculated;
    });

    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/categories', 'layout');
    revalidatePath('/products', 'layout');
    revalidatePath('/admin');
    revalidatePath('/admin/inventory');
    revalidatePath('/admin/products');

    return {
      success: true,
      message: `Stock updated to ${newStock} unit(s).`,
      newStock,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to adjust stock.',
    };
  }
}

export async function updateLowStockThresholdAction(
  input: unknown
): Promise<InventoryActionResult> {
  await requireAdminForAction();
  const parsed = ThresholdUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid threshold value.',
    };
  }

  await prisma.inventoryItem.update({
    where: { id: parsed.data.inventoryItemId },
    data: { lowStockThreshold: parsed.data.lowStockThreshold },
  });

  revalidatePath('/admin');
  revalidatePath('/admin/inventory');

  return { success: true, message: 'Low stock alert threshold saved.' };
}

export async function syncApiCatalogInventoryAction(): Promise<InventoryActionResult> {
  const session = await requireAdminForAction();
  let added = 0;

  for (const product of MOCK_PRODUCTS) {
    const exists = await prisma.inventoryItem.findUnique({
      where: { productId: product.id },
      select: { id: true },
    });

    if (exists) continue;

    const primaryImage =
      product.images.find((img) => img.isPrimary)?.url || product.images[0]?.url || null;

    const item = await prisma.inventoryItem.create({
      data: {
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        brand: product.brand,
        categorySlug: product.categorySlug,
        subCategorySlug: product.subCategorySlug || null,
        price: product.price,
        currency: product.currency || 'BIRR',
        imageUrl: primaryImage,
        source: ProductSource.API_CATALOG,
        stockQuantity: product.stockQuantity,
        lowStockThreshold: 5,
        inStock: product.stockQuantity > 0,
        soldCount: 0,
      },
    });

    await prisma.stockMovement.create({
      data: {
        inventoryItemId: item.id,
        delta: product.stockQuantity,
        previousStock: 0,
        newStock: product.stockQuantity,
        type: StockMovementType.INITIAL_SEED,
        reason: 'Synced from lib/api.ts',
        adminUserId: session.user.id,
      },
    });

    added += 1;
  }

  revalidatePath('/');
  revalidatePath('/search');
  revalidatePath('/categories', 'layout');
  revalidatePath('/products', 'layout');
  revalidatePath('/admin');
  revalidatePath('/admin/inventory');

  return {
    success: true,
    message:
      added > 0
        ? `Synced ${added} new product(s) from lib/api.ts.`
        : 'All lib/api.ts products are already tracked in inventory.',
  };
}
