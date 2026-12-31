import type { Metadata } from 'next';
import { ProductDetailView } from './product-detail';

export const metadata: Metadata = { title: 'Producto' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductDetailView id={(await params).id} />;
}
