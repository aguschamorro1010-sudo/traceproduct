import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import { Login } from './login';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return (
    <Providers>
      <Login />
    </Providers>
  );
}
