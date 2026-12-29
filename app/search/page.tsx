import { Suspense } from 'react';
import { getCatalogProducts } from '@/lib/catalog';
import SearchContent from '@/components/search/SearchContent';

export const dynamic = 'force-dynamic';

export default async function SearchPage() {
  const products = await getCatalogProducts();

  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading products...</div>}>
      <SearchContent products={products} />
    </Suspense>
  );
}
