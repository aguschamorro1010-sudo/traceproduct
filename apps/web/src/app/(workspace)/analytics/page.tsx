import type { Metadata } from 'next';
import { Analytics } from './analytics';

export const metadata: Metadata = { title: 'Analítica' };

export default function Page() {
  return <Analytics />;
}
