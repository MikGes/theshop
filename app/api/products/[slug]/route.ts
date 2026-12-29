import { NextResponse } from 'next/server';
import { getCatalogProductBySlug } from '@/lib/catalog';

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await getCatalogProductBySlug(slug);

    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error('Failed to load product by slug:', error);
    return NextResponse.json({ error: 'Failed to load product.' }, { status: 500 });
  }
}
