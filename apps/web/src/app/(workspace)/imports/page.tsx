import type { Metadata } from 'next';
import { Imports } from './imports';

export const metadata: Metadata = { title: 'Importación' };

export default function Page() {
  return <Imports />;
}
