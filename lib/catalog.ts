import 'server-only';
import { prisma } from '@/lib/prisma';
import { MOCK_PRODUCTS } from '@/lib/api';
import type { Product, ProductImage, ProductSpecification } from '@/types/ecommerce';

/**
 * Safely casts Prisma Json values into typed ProductImage[].
 */
export function normalizeProductImages(raw: unknown): ProductImage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => ({
      url: String(item.url ?? ''),
      altText: String(item.altText ?? ''),
      isPrimary: Boolean(item.isPrimary),
    }))
    .filter((img) => img.url.length > 0);
}

/**
 * Safely casts Prisma Json values into typed ProductSpecification[].
 */
export function normalizeProductSpecs(raw: unknown): ProductSpecification[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => ({
      label: String(item.label ?? ''),
      value: String(item.value ?? ''),
    }))
    .filter((spec) => spec.label.length > 0 && spec.value.length > 0);
}

/**
 * Unified catalog helper:
 * Starts with MOCK_PRODUCTS from lib/api.ts, applies live stock levels from InventoryItem,
 * and concatenates all DATABASE products managed via the admin panel.
 */
export async function getCatalogProducts(): Promise<Product[]> {
  const [dbProducts, inventoryRows] = await Promise.all([
    prisma.product.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.inventoryItem.findMany({
      select: {
        productId: true,
        productSlug: true,
        stockQuantity: true,
        inStock: true,
      },
    }),
  ]);

  const stockById = new Map(inventoryRows.map((row) => [row.productId, row]));
  const stockBySlug = new Map(inventoryRows.map((row) => [row.productSlug, row]));

  const mappedDbProducts: Product[] = dbProducts.map((p) => {
    const inv = stockById.get(p.id) ?? stockBySlug.get(p.slug);
    const stockQuantity = inv ? inv.stockQuantity : p.stockQuantity;
    const inStock = inv ? inv.inStock : p.inStock;

    return {
      id: p.id,
      slug: p.slug,
      gtin: p.gtin || undefined,
      name: p.name,
      brand: p.brand,
      categorySlug: p.categorySlug,
      subCategorySlug: p.subCategorySlug,
      description: p.description,
      price: Number(p.price),
      currency: p.currency,
      images: normalizeProductImages(p.images),
      inStock,
      stockQuantity,
      ratingAverage: p.ratingAverage,
      reviewCount: p.reviewCount,
      specifications: normalizeProductSpecs(p.specifications),
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  const dbSlugs = new Set(mappedDbProducts.map((p) => p.slug));

  const apiProducts: Product[] = MOCK_PRODUCTS.filter((p) => !dbSlugs.has(p.slug)).map((p) => {
    const inv = stockById.get(p.id) ?? stockBySlug.get(p.slug);
    if (!inv) return p;
    return {
      ...p,
      stockQuantity: inv.stockQuantity,
      inStock: inv.inStock,
    };
  });

  return [...apiProducts, ...mappedDbProducts];
}

export async function getCatalogProductBySlug(slug: string): Promise<Product | null> {
  const all = await getCatalogProducts();
  return all.find((p) => p.slug === slug) ?? null;
}
