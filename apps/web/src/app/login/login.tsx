'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createWorkspaceSchema, type DemoAccount } from '@traceproduct/contracts';
import { Alert, Button, Field, Icon, Input, Logo, Select, Tabs } from '@traceproduct/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { countryOptions } from '@/lib/format';
import { roleLabels } from '@/lib/labels';

const tabs = [
  { value: 'demo', label: 'Entrar en la demo' },
  { value: 'new', label: 'Crear una empresa' },
] as const;

export function Login() {
  const [tab, setTab] = useState<(typeof tabs)[number]['value']>('demo');
  const router = useRouter();
  const queryClient = useQueryClient();
  const enter = () => {
    // Nothing from the previous company may stay in memory.
    queryClient.clear();
    router.replace('/dashboard');
  };
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-4">
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-primary-dark">
          <Logo /> TraceProduct
        </p>
        <h1 className="text-[32px] leading-tight">Pasaportes digitales para productos textiles</h1>
        <p className="text-muted">
          Reúne composición, origen y cuidado de cada prenda, revísalos y publícalos con un código
          QR.
        </p>
      </header>
      <Tabs label="Forma de entrar" tabs={tabs} value={tab} onChange={setTab}>
        {tab === 'demo' ? <DemoAccounts onEnter={enter} /> : <NewWorkspace onEnter={enter} />}
      </Tabs>
      <Alert tone="neutral" title="Entorno de demostración">
        Se entra sin contraseña y todos los datos son ficticios. No introduzcas información real.
      </Alert>
    </main>
  );
}

function DemoAccounts({ onEnter }: { onEnter: () => void }) {
  const accounts = useQuery({
    queryKey: ['demo-accounts'],
    queryFn: () => api<{ items: DemoAccount[] }>('/session/demo-accounts'),
  });
  const signIn = useMutation({
    mutationFn: (accountId: string) => api('/session', { json: { accountId } }),
    onSuccess: onEnter,
  });
  return (
    <QueryView query={accounts}>
      {({ items }) => (
        <div className="flex flex-col gap-6">
          {signIn.isError && <Alert tone="danger">{messageOf(signIn.error)}</Alert>}
          {[...new Set(items.map((item) => item.workspaceName))].map((workspace) => (
            <section key={workspace}>
              <h2 className="mb-2 text-lg">{workspace}</h2>
              <ul className="divide-y divide-line rounded-card border border-line bg-surface">
                {items
                  .filter((item) => item.workspaceName === workspace)
                  .map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={signIn.isPending}
                        onClick={() => signIn.mutate(item.id)}
                        className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-2 text-left hover:bg-canvas"
                      >
                        <span>
                          <span className="block font-medium">{item.name}</span>
                          <span className="block text-sm text-muted">{roleLabels[item.role]}</span>
                        </span>
                        <Icon name="chevron" className="text-muted" />
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </QueryView>
  );
}

type WorkspaceForm = z.input<typeof createWorkspaceSchema>;

function NewWorkspace({ onEnter }: { onEnter: () => void }) {
  const { register, handleSubmit, formState } = useForm<WorkspaceForm>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: '', country: '', adminName: '' },
  });
  const create = useMutation({
    mutationFn: (json: WorkspaceForm) => api('/workspaces', { json }),
    onSuccess: onEnter,
  });
  const { errors } = formState;
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit((values) => create.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {create.isError && <Alert tone="danger">{messageOf(create.error)}</Alert>}
      <Field label="Nombre de la empresa" required error={errors.name?.message}>
        {(props) => <Input {...props} {...register('name')} />}
      </Field>
      <Field label="País" required error={errors.country?.message}>
        {(props) => (
          <Select {...props} {...register('country')}>
            <option value="">Selecciona un país</option>
            {countryOptions.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field
        label="Tu nombre"
        help="Entrarás como administrador."
        required
        error={errors.adminName?.message}
      >
        {(props) => <Input {...props} autoComplete="name" {...register('adminName')} />}
      </Field>
      <Button type="submit" loading={create.isPending} className="self-start">
        Crear empresa
      </Button>
    </form>
  );
}
