import crypto from 'crypto';
import { PrismaClient, ProductSource, StockMovementType } from '@prisma/client';
import { MOCK_PRODUCTS } from '../lib/api';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error(
      'Missing ADMIN_USERNAME or ADMIN_PASSWORD in environment (.env).'
    );
  }

  console.log(`Seeding admin user "${username}"...`);
  const passwordHash = hashPassword(password);

  const admin = await prisma.adminUser.upsert({
    where: { username },
    update: {
      passwordHash,
      displayName: 'System Administrator',
      role: 'ADMIN',
    },
    create: {
      username,
      passwordHash,
      displayName: 'System Administrator',
      role: 'ADMIN',
    },
  });

  console.log(`Synced admin user id=${admin.id}`);

  // Seed InventoryItem rows for existing lib/api.ts catalog so stock tracking works immediately.
  // Existing rows are NOT overwritten so manual stock adjustments persist across re-seeds.
  let createdCount = 0;
  let skippedCount = 0;

  for (const product of MOCK_PRODUCTS) {
    const existing = await prisma.inventoryItem.findUnique({
      where: { productId: product.id },
      select: { id: true },
    });

    if (existing) {
      skippedCount += 1;
      continue;
    }

    const primaryImage =
      product.images.find((img) => img.isPrimary)?.url ||
      product.images[0]?.url ||
      null;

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
        reason: 'Initial catalog stock imported from lib/api.ts',
        adminUserId: admin.id,
      },
    });

    createdCount += 1;
  }

  console.log(
    `Inventory seed complete: ${createdCount} created, ${skippedCount} already existed (total API catalog: ${MOCK_PRODUCTS.length}).`
  );
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
