import type { Metadata } from 'next';
import { PassportWorkspace } from './passport-workspace';

export const metadata: Metadata = { title: 'Editor de pasaporte' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PassportWorkspace id={(await params).id} />;
}
