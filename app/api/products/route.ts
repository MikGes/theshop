import { NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog';

export async function GET() {
  try {
    const products = await getCatalogProducts();
    return NextResponse.json({ products, count: products.length });
  } catch (error) {
    console.error('Failed to load catalog products:', error);
    return NextResponse.json(
      { error: 'Failed to load products.' },
      { status: 500 }
    );
  }
}
