import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  type OrderStatusValue,
  type PaymentStatusValue,
} from '@/lib/constants';

export function OrderStatusBadge({ status }: { status: string }) {
  const meta = ORDER_STATUS_META[status as OrderStatusValue] ?? {
    label: status,
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    dotClass: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const meta = PAYMENT_STATUS_META[status as PaymentStatusValue] ?? {
    label: status,
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const isDb = source === 'DATABASE';
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
        isDb
          ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
          : 'bg-slate-100 text-slate-600 ring-slate-500/20'
      }`}
    >
      {isDb ? 'Database' : 'API Catalog'}
    </span>
  );
}
