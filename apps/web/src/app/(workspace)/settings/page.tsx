import type { Metadata } from 'next';
import { Settings } from './settings';

export const metadata: Metadata = { title: 'Configuración' };

export default function Page() {
  return <Settings />;
}
