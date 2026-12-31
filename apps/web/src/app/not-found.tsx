import { buttonClass } from '@traceproduct/ui';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-prose flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-[28px]">Esta página no existe</h1>
      <p className="text-muted">Revisa la dirección o vuelve al inicio.</p>
      <Link className={buttonClass('primary')} href="/dashboard">
        Ir al inicio
      </Link>
    </main>
  );
}
