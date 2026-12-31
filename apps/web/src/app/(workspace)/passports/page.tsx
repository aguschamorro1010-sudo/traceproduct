import type { Metadata } from 'next';
import { PassportList } from './passport-list';

export const metadata: Metadata = { title: 'Pasaportes' };

export default function Page() {
  return <PassportList />;
}
