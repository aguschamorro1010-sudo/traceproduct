import type { Metadata } from 'next';
import { Activity } from './activity';

export const metadata: Metadata = { title: 'Actividad' };

export default function Page() {
  return <Activity />;
}
