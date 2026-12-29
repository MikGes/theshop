export const ORDER_STATUS_OPTIONS = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  'UNPAID',
  'PENDING_VERIFICATION',
  'PAID',
  'PARTIALLY_PAID',
  'FAILED',
  'REFUNDED',
] as const;

export const PAYMENT_METHOD_OPTIONS = [
  'TELEBIRR',
  'CBE',
  'CASH_ON_DELIVERY',
  'OTHER',
] as const;

export type OrderStatusValue = (typeof ORDER_STATUS_OPTIONS)[number];
export type PaymentStatusValue = (typeof PAYMENT_STATUS_OPTIONS)[number];
export type PaymentMethodValue = (typeof PAYMENT_METHOD_OPTIONS)[number];

export const ORDER_STATUS_META: Record<
  OrderStatusValue,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    dotClass: 'bg-amber-500',
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    dotClass: 'bg-sky-500',
  },
  PROCESSING: {
    label: 'Processing',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    dotClass: 'bg-indigo-500',
  },
  PACKED: {
    label: 'Packed',
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    dotClass: 'bg-violet-500',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    badgeClass: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    dotClass: 'bg-blue-500',
  },
  DELIVERED: {
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dotClass: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    dotClass: 'bg-rose-500',
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatusValue,
  { label: string; badgeClass: string }
> = {
  UNPAID: {
    label: 'Unpaid',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  },
  PENDING_VERIFICATION: {
    label: 'Pending Verification',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  },
  PAID: {
    label: 'Paid',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  PARTIALLY_PAID: {
    label: 'Partially Paid',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  FAILED: {
    label: 'Failed',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
  REFUNDED: {
    label: 'Refunded',
    badgeClass: 'bg-purple-50 text-purple-700 ring-purple-600/20',
  },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodValue, string> = {
  TELEBIRR: 'Telebirr',
  CBE: 'CBE Transfer',
  CASH_ON_DELIVERY: 'Cash on Delivery',
  OTHER: 'Other',
};

export const STOCK_MOVEMENT_LABELS: Record<string, string> = {
  INITIAL_SEED: 'Initial Seed',
  MANUAL_INCREMENT: 'Manual Restock (+)',
  MANUAL_DECREMENT: 'Manual Deduction (-)',
  MANUAL_SET: 'Manual Override (=)',
  SALE: 'Order Sale',
  CANCEL_RESTORE: 'Cancelled Order Restore',
  RETURN: 'Customer Return',
};

export const KNOWN_CATEGORIES = [
  { slug: 'personal-care', name: 'Personal Care & Hygiene' },
  { slug: 'supplements', name: 'Health & Supplements' },
  { slug: 'pantry', name: 'Pantry & Confectionery' },
  { slug: 'home-care', name: 'Home Care' },
] as const;

export const KNOWN_SUBCATEGORIES = [
  'air-fresheners',
  'bar-soap',
  'bath-body',
  'body-wash',
  'breakfast-cereal',
  'chewing-gum',
  'collagen',
  'confectionery',
  'cooking-oils',
  'deodorant',
  'fragrance',
  'grains-seeds',
  'groceries',
  'hair-care',
  'hair-styling',
  'herbal',
  'instant-noodles',
  'lotions',
  'minerals',
  'nut-butter',
  'nuts-seeds',
  'omega-3',
  'oral-care',
  'personal-care',
  'sauces-condiments',
  'seasonings-spices',
  'skin-care',
  'spreads',
  'sun-care',
  'vitamins',
] as const;

export const CURRENCY_OPTIONS = ['BIRR', 'ETB', 'USD'] as const;

export function formatMoney(amount: number | string, currency = 'BIRR'): string {
  const num = Number(amount) || 0;
  const displayCurrency = currency === 'BIRR' ? 'ETB' : currency;
  return `${num.toLocaleString('en-ET', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${displayCurrency}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
