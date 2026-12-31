'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cx, Icon, IconButton, LoadingBlock, Logo, type IconName } from '@traceproduct/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import { roleLabels } from '@/lib/labels';
import { SessionContext, useSessionQuery } from '@/lib/session';
import { QueryView } from './query-view';

const navigation: { href: string; label: string; icon: IconName }[] = [
  { href: '/dashboard', label: 'Inicio', icon: 'home' },
  { href: '/products', label: 'Productos', icon: 'product' },
  { href: '/passports', label: 'Pasaportes', icon: 'passport' },
  { href: '/materials', label: 'Materiales', icon: 'material' },
  { href: '/documents', label: 'Documentos', icon: 'document' },
  { href: '/imports', label: 'Importación', icon: 'import' },
  { href: '/integrations', label: 'Integraciones', icon: 'integration' },
  { href: '/analytics', label: 'Analítica', icon: 'chart' },
  { href: '/activity', label: 'Actividad', icon: 'history' },
  { href: '/settings', label: 'Configuración', icon: 'settings' },
];

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const session = useSessionQuery();
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState('');
  const signedOut = session.error instanceof ApiError && session.error.status === 401;

  useEffect(() => {
    if (signedOut) router.replace('/login');
  }, [signedOut, router]);
  useEffect(() => menu.current?.close(), [pathname]);

  const signOut = useMutation({
    mutationFn: () => api('/session', { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.clear();
      router.replace('/login');
    },
  });
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    router.push(`/products?search=${encodeURIComponent(search.trim())}`);
  };

  if (signedOut) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <LoadingBlock label="Abriendo la página de acceso" />
      </main>
    );
  }

  const links = (
    <nav aria-label="Principal" className="on-dark flex flex-col gap-1">
      {navigation.map(({ href, label, icon }) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className={cx(
              'flex min-h-10 items-center gap-3 rounded-control px-3 text-sm',
              current
                ? 'bg-accent font-semibold text-primary-dark'
                : 'text-surface hover:bg-primary',
            )}
          >
            <Icon name={icon} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
  const brand = (
    <span className="flex items-center gap-2 font-display text-lg font-semibold text-surface">
      <Logo /> TraceProduct
    </span>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-50 rounded-control bg-surface p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto bg-primary-dark p-4 lg:flex">
        <div className="px-3 pt-2">{brand}</div>
        {links}
      </aside>
      <dialog
        ref={menu}
        aria-label="Menú"
        className="m-0 h-dvh max-h-none w-64 bg-primary-dark p-4"
      >
        <div className="mb-6 flex items-center justify-between">
          {brand}
          <IconButton
            label="Cerrar menú"
            icon="close"
            className="text-surface! hover:bg-primary!"
            onClick={() => menu.current?.close()}
          />
        </div>
        {links}
      </dialog>

      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2 sm:px-8">
          <IconButton
            label="Abrir menú"
            icon="menu"
            className="lg:hidden"
            onClick={() => menu.current?.showModal()}
          />
          <p className="font-display font-semibold">{session.data?.workspace.name}</p>
          <form
            role="search"
            onSubmit={submitSearch}
            className="relative ml-auto hidden w-72 sm:block"
          >
            <label htmlFor="global-search" className="sr-only">
              Buscar productos por nombre o SKU
            </label>
            <Icon name="search" size={18} className="absolute top-2.5 left-3 text-muted" />
            <input
              id="global-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o SKU"
              className="h-10 w-full rounded-control border border-control bg-surface pr-3 pl-10 text-sm placeholder:text-muted"
            />
          </form>
          {session.data && (
            <div className="ml-auto flex items-center gap-2 text-sm sm:ml-0">
              <div className="text-right leading-tight">
                <p className="font-medium">{session.data.name}</p>
                <p className="text-xs text-muted">{roleLabels[session.data.role]}</p>
              </div>
              <IconButton label="Cerrar sesión" icon="logout" onClick={() => signOut.mutate()} />
            </div>
          )}
        </header>
        <main id="content" tabIndex={-1} className="mx-auto max-w-7xl p-4 outline-none sm:p-8">
          <QueryView query={session}>
            {(data) => <SessionContext value={data}>{children}</SessionContext>}
          </QueryView>
        </main>
      </div>
    </div>
  );
}
