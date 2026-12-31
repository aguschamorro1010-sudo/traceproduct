import type { Metadata } from 'next';
import { Integrations } from './integrations';

export const metadata: Metadata = { title: 'Integraciones' };

export default function Page() {
  return <Integrations />;
}
