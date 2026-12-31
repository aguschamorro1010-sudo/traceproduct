import type { Metadata } from 'next';
import { Materials } from './materials';

export const metadata: Metadata = { title: 'Materiales' };

export default function Page() {
  return <Materials />;
}
