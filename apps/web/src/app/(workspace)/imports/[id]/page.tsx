import type { Metadata } from 'next';
import { ImportDetail } from './import-detail';

export const metadata: Metadata = { title: 'Importación' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ImportDetail id={(await params).id} />;
}
