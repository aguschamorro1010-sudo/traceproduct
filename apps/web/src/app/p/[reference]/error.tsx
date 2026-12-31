'use client';

import { Button } from '@traceproduct/ui';

export default function PassportError() {
  return (
    <main className="mx-auto flex max-w-[38rem] flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-[28px] leading-tight">No se pudo cargar el pasaporte</h1>
      <p>El servicio no responde. Espera un momento y vuelve a intentarlo.</p>
      <p lang="en" className="text-muted">
        The service is not responding. Wait a moment and try again.
      </p>
      <Button onClick={() => window.location.reload()}>Reintentar</Button>
    </main>
  );
}
