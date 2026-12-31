import type { Metadata } from 'next';
import { ProductCatalog } from './product-catalog';

export const metadata: Metadata = { title: 'Productos' };

export default function Page() {
  return <ProductCatalog />;
}
