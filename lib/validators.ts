import { z } from 'zod';
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '@/lib/constants';

export const LoginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1, 'Image URL is required.')
  .refine(
    (val) => {
      if (val.startsWith('/')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Enter a valid http(s):// URL or local /products/... path.' }
  );

export const ProductImageSchema = z.object({
  url: safeImageUrlSchema,
  altText: z.string().trim().min(1, 'Image alt text is required.').max(200),
  isPrimary: z.boolean().optional().default(false),
});

export const ProductSpecificationSchema = z.object({
  label: z.string().trim().min(1, 'Spec label is required.').max(100),
  value: z.string().trim().min(1, 'Spec value is required.').max(300),
});

export const ProductFormSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters.')
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can only contain lowercase letters, numbers, and hyphens.'),
  gtin: z.string().trim().max(64).optional().default(''),
  name: z.string().trim().min(2, 'Product name is required.').max(200),
  brand: z.string().trim().min(1, 'Brand is required.').max(120),
  categorySlug: z
    .string()
    .trim()
    .min(2, 'Category slug is required.')
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase slug format (e.g. personal-care).'),
  subCategorySlug: z
    .string()
    .trim()
    .min(2, 'Sub-category slug is required.')
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase slug format (e.g. skin-care).'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters.').max(4000),
  price: z.coerce.number().finite().positive('Price must be greater than 0.'),
  currency: z.string().trim().min(2).max(10).default('BIRR'),
  images: z.array(ProductImageSchema).min(1, 'Add at least one image URL.'),
  inStock: z.boolean().default(true),
  stockQuantity: z.coerce.number().int().min(0, 'Stock cannot be negative.').default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  ratingAverage: z.coerce.number().min(0, 'Min rating is 0.').max(5, 'Max rating is 5.').default(0),
  reviewCount: z.coerce.number().int().min(0, 'Review count cannot be negative.').default(0),
  specifications: z.array(ProductSpecificationSchema).default([]),
});

export const StockAdjustSchema = z.object({
  inventoryItemId: z.string().min(1, 'Inventory item is required.'),
  mode: z.enum(['increment', 'decrement', 'set']),
  amount: z.coerce.number().int().min(0, 'Amount must be 0 or greater.'),
  reason: z.string().trim().max(250).optional().default(''),
  movementType: z
    .enum(['MANUAL_INCREMENT', 'MANUAL_DECREMENT', 'MANUAL_SET', 'RETURN'])
    .optional(),
});

export const ThresholdUpdateSchema = z.object({
  inventoryItemId: z.string().min(1),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000),
});

export const OrderUpdateSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(ORDER_STATUS_OPTIONS),
  paymentStatus: z.enum(PAYMENT_STATUS_OPTIONS),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS).nullable().optional(),
  paymentReference: z.string().trim().max(120).optional().default(''),
  discountAmount: z.coerce.number().min(0).default(0),
  deliveryFee: z.coerce.number().min(0).default(0),
  adminNotes: z.string().trim().max(2000).optional().default(''),
  autoManageStock: z.boolean().default(true),
});

export const ManualOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name is required.').max(150),
  customerPhone: z.string().trim().min(6, 'Phone number is required.').max(40),
  source: z.enum(['Manual Admin', 'Telegram DM', 'Phone Order', 'Walk-In']).default('Manual Admin'),
  freeDeliveryLocation: z.string().trim().max(120).optional().default(''),
  deliveryAddress: z.string().trim().min(2, 'Delivery address is required.').max(300),
  customerNotes: z.string().trim().max(1000).optional().default(''),
  telegramUser: z.string().trim().max(100).optional().default(''),
  paymentStatus: z.enum(PAYMENT_STATUS_OPTIONS).default('PENDING_VERIFICATION'),
  paymentMethod: z.enum(PAYMENT_METHOD_OPTIONS).nullable().optional(),
  paymentReference: z.string().trim().max(120).optional().default(''),
  status: z.enum(ORDER_STATUS_OPTIONS).default('PENDING'),
  discountAmount: z.coerce.number().min(0).default(0),
  deliveryFee: z.coerce.number().min(0).default(0),
  deductStockNow: z.boolean().default(false),
  adminNotes: z.string().trim().max(2000).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().optional(),
        productSlug: z.string().optional(),
        productName: z.string().trim().min(1, 'Item name is required.'),
        brand: z.string().optional(),
        imageUrl: z.string().optional(),
        unitPrice: z.coerce.number().positive('Unit price must be > 0.'),
        quantity: z.coerce.number().int().positive('Quantity must be >= 1.'),
      })
    )
    .min(1, 'Add at least one item to the order.'),
});
