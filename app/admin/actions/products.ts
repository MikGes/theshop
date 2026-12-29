'use server';

import { revalidatePath } from 'next/cache';
import { ProductSource, StockMovementType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdminForAction } from '@/lib/auth';
import { ProductFormSchema } from '@/lib/validators';

export type ProductActionResult<T = undefined> = {
  success: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  data?: T;
};

function ensurePrimaryImage<T extends { isPrimary?: boolean }>(images: T[]): T[] {
  const hasPrimary = images.some((img) => img.isPrimary);
  if (hasPrimary) {
    let seen = false;
    return images.map((img) => {
      if (img.isPrimary && !seen) {
        seen = true;
        return { ...img, isPrimary: true };
      }
      return { ...img, isPrimary: false };
    });
  }
  return images.map((img, idx) => ({ ...img, isPrimary: idx === 0 }));
}

export async function createProductAction(
  input: unknown
): Promise<ProductActionResult<{ id: string; slug: string }>> {
  const session = await requireAdminForAction();
  const parsed = ProductFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Please check product fields.',
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const data = parsed.data;
  const images = ensurePrimaryImage(data.images);
  const primaryImageUrl = images.find((i) => i.isPrimary)?.url || images[0]?.url || null;
  const inStock = data.stockQuantity > 0 ? data.inStock : false;

  try {
    const existingSlug = await prisma.product.findUnique({
      where: { slug: data.slug },
      select: { id: true },
    });

    if (existingSlug) {
      return {
        success: false,
        error: `A database product with slug "${data.slug}" already exists.`,
      };
    }

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          slug: data.slug,
          gtin: data.gtin || null,
          name: data.name,
          brand: data.brand,
          categorySlug: data.categorySlug,
          subCategorySlug: data.subCategorySlug,
          description: data.description,
          price: data.price,
          currency: data.currency,
          images,
          inStock,
          stockQuantity: data.stockQuantity,
          ratingAverage: data.ratingAverage,
          reviewCount: data.reviewCount,
          specifications: data.specifications,
          source: ProductSource.DATABASE,
        },
      });

      const inv = await tx.inventoryItem.upsert({
        where: { productSlug: product.slug },
        update: {
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          categorySlug: product.categorySlug,
          subCategorySlug: product.subCategorySlug,
          price: data.price,
          currency: data.currency,
          imageUrl: primaryImageUrl,
          source: ProductSource.DATABASE,
          stockQuantity: data.stockQuantity,
          lowStockThreshold: data.lowStockThreshold,
          inStock,
        },
        create: {
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          brand: product.brand,
          categorySlug: product.categorySlug,
          subCategorySlug: product.subCategorySlug,
          price: data.price,
          currency: data.currency,
          imageUrl: primaryImageUrl,
          source: ProductSource.DATABASE,
          stockQuantity: data.stockQuantity,
          lowStockThreshold: data.lowStockThreshold,
          inStock,
          soldCount: 0,
        },
      });

      await tx.stockMovement.create({
        data: {
          inventoryItemId: inv.id,
          delta: data.stockQuantity,
          previousStock: 0,
          newStock: data.stockQuantity,
          type: StockMovementType.INITIAL_SEED,
          reason: 'Initial stock when database product was created',
          adminUserId: session.user.id,
        },
      });

      return product;
    });

    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/categories', 'layout');
    revalidatePath('/products', 'layout');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: `Product "${created.name}" added to database.`,
      data: { id: created.id, slug: created.slug },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create product.',
    };
  }
}

export async function updateProductAction(
  productId: string,
  input: unknown
): Promise<ProductActionResult<{ id: string; slug: string }>> {
  const session = await requireAdminForAction();
  const parsed = ProductFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Please check product fields.',
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const data = parsed.data;
  const images = ensurePrimaryImage(data.images);
  const primaryImageUrl = images.find((i) => i.isPrimary)?.url || images[0]?.url || null;
  const inStock = data.stockQuantity > 0 ? data.inStock : false;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id: productId } });
      if (!existing) throw new Error('Product not found.');

      if (existing.slug !== data.slug) {
        const conflict = await tx.product.findUnique({ where: { slug: data.slug } });
        if (conflict) {
          throw new Error(`Slug "${data.slug}" is already used by another product.`);
        }
      }

      const product = await tx.product.update({
        where: { id: productId },
        data: {
          slug: data.slug,
          gtin: data.gtin || null,
          name: data.name,
          brand: data.brand,
          categorySlug: data.categorySlug,
          subCategorySlug: data.subCategorySlug,
          description: data.description,
          price: data.price,
          currency: data.currency,
          images,
          inStock,
          stockQuantity: data.stockQuantity,
          ratingAverage: data.ratingAverage,
          reviewCount: data.reviewCount,
          specifications: data.specifications,
        },
      });

      const inv = await tx.inventoryItem.findUnique({ where: { productId } });
      if (inv) {
        const prevStock = inv.stockQuantity;
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: {
            productSlug: product.slug,
            productName: product.name,
            brand: product.brand,
            categorySlug: product.categorySlug,
            subCategorySlug: product.subCategorySlug,
            price: data.price,
            currency: data.currency,
            imageUrl: primaryImageUrl,
            stockQuantity: data.stockQuantity,
            lowStockThreshold: data.lowStockThreshold,
            inStock,
          },
        });

        if (prevStock !== data.stockQuantity) {
          await tx.stockMovement.create({
            data: {
              inventoryItemId: inv.id,
              delta: data.stockQuantity - prevStock,
              previousStock: prevStock,
              newStock: data.stockQuantity,
              type: StockMovementType.MANUAL_SET,
              reason: 'Updated from Product Editor',
              adminUserId: session.user.id,
            },
          });
        }
      } else {
        await tx.inventoryItem.create({
          data: {
            productId: product.id,
            productSlug: product.slug,
            productName: product.name,
            brand: product.brand,
            categorySlug: product.categorySlug,
            subCategorySlug: product.subCategorySlug,
            price: data.price,
            currency: data.currency,
            imageUrl: primaryImageUrl,
            source: ProductSource.DATABASE,
            stockQuantity: data.stockQuantity,
            lowStockThreshold: data.lowStockThreshold,
            inStock,
            soldCount: 0,
          },
        });
      }

      return product;
    });

    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/categories', 'layout');
    revalidatePath('/products', 'layout');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath(`/admin/products/${productId}`);
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: `Product "${updated.name}" updated.`,
      data: { id: updated.id, slug: updated.slug },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update product.',
    };
  }
}

export async function deleteProductAction(productId: string): Promise<ProductActionResult> {
  await requireAdminForAction();

  try {
    await prisma.$transaction(async (tx) => {
      await tx.inventoryItem.deleteMany({ where: { productId } });
      await tx.product.delete({ where: { id: productId } });
    });

    revalidatePath('/');
    revalidatePath('/search');
    revalidatePath('/categories', 'layout');
    revalidatePath('/products', 'layout');
    revalidatePath('/admin');
    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');

    return { success: true, message: 'Product removed from database.' };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete product.',
    };
  }
}
