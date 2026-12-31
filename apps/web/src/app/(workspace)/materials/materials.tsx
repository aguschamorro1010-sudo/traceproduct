'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  materialInputSchema,
  supplierInputSchema,
  type Material,
  type Supplier,
} from '@traceproduct/contracts';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  Tabs,
  useToast,
} from '@traceproduct/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { countryName, countryOptions } from '@/lib/format';
import { useCan } from '@/lib/session';

const tabs = [
  { value: 'materials', label: 'Materiales' },
  { value: 'suppliers', label: 'Proveedores' },
] as const;

type Editing =
  { type: 'material'; item: Material | null } | { type: 'supplier'; item: Supplier | null };

export const useMaterials = () =>
  useQuery({
    queryKey: ['materials'],
    queryFn: () => api<{ items: Material[] }>('/materials'),
  });
export const useSuppliers = () =>
  useQuery({
    queryKey: ['suppliers'],
    queryFn: () => api<{ items: Supplier[] }>('/suppliers'),
  });

export function Materials() {
  const [tab, setTab] = useState<(typeof tabs)[number]['value']>('materials');
  const [editing, setEditing] = useState<Editing | null>(null);
  const canWrite = useCan('material:write');
  const materials = useMaterials();
  const suppliers = useSuppliers();
  const queryClient = useQueryClient();
  const toast = useToast();
  const done = async (message: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['materials'] }),
      queryClient.invalidateQueries({ queryKey: ['suppliers'] }),
    ]);
    setEditing(null);
    toast(message);
  };
  const type = tab === 'materials' ? 'material' : 'supplier';
  const createLabel = type === 'material' ? 'Crear material' : 'Crear proveedor';
  const create = canWrite && (
    <Button icon="plus" onClick={() => setEditing({ type, item: null })}>
      {createLabel}
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Materiales y proveedores"
        description="Los cambios no alteran los pasaportes ya publicados."
        actions={create}
      />
      <Tabs label="Referencias" tabs={tabs} value={tab} onChange={setTab}>
        {tab === 'materials' ? (
          <QueryView query={materials}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState title="Todavía no hay materiales">
                  Se añaden aquí o al importar productos con composición.
                </EmptyState>
              ) : (
                <Table caption="Materiales">
                  <thead>
                    <tr>
                      <th scope="col">Material</th>
                      <th scope="col">Origen</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Productos</th>
                      {canWrite && <th scope="col">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row" className="border-t border-line font-medium">
                          {item.name}
                        </th>
                        <td>
                          {item.originCountry ? countryName(item.originCountry) : 'Sin indicar'}
                        </td>
                        <td>{item.supplierName ?? 'Sin indicar'}</td>
                        <td className="tabular-nums">{item.productCount}</td>
                        {canWrite && (
                          <td>
                            <Button
                              variant="quiet"
                              small
                              aria-label={`Editar ${item.name}`}
                              onClick={() => setEditing({ type: 'material', item })}
                            >
                              Editar
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )
            }
          </QueryView>
        ) : (
          <QueryView query={suppliers}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState title="Todavía no hay proveedores" />
              ) : (
                <Table caption="Proveedores">
                  <thead>
                    <tr>
                      <th scope="col">Proveedor</th>
                      <th scope="col">País</th>
                      <th scope="col">Contacto (nunca se publica)</th>
                      {canWrite && <th scope="col">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row" className="border-t border-line font-medium">
                          {item.name}
                        </th>
                        <td>{countryName(item.country)}</td>
                        <td>{item.contactEmail ?? 'Sin indicar'}</td>
                        {canWrite && (
                          <td>
                            <Button
                              variant="quiet"
                              small
                              aria-label={`Editar ${item.name}`}
                              onClick={() => setEditing({ type: 'supplier', item })}
                            >
                              Editar
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )
            }
          </QueryView>
        )}
      </Tabs>
      <Dialog
        side
        open={editing !== null}
        title={
          editing?.item
            ? `Editar ${editing.item.name}`
            : editing?.type === 'supplier'
              ? 'Crear proveedor'
              : 'Crear material'
        }
        onClose={() => setEditing(null)}
      >
        {editing?.type === 'material' && (
          <MaterialForm
            item={editing.item}
            suppliers={suppliers.data?.items ?? []}
            onClose={() => setEditing(null)}
            onSaved={() => void done('Material guardado.')}
          />
        )}
        {editing?.type === 'supplier' && (
          <SupplierForm
            item={editing.item}
            onClose={() => setEditing(null)}
            onSaved={() => void done('Proveedor guardado.')}
          />
        )}
      </Dialog>
    </>
  );
}

const emptyToNull = { setValueAs: (value: string | null) => value || null };

function MaterialForm({
  item,
  suppliers,
  onClose,
  onSaved,
}: {
  item: Material | null;
  suppliers: Supplier[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { register, handleSubmit, formState } = useForm<z.input<typeof materialInputSchema>>({
    resolver: zodResolver(materialInputSchema),
    defaultValues: {
      name: item?.name ?? '',
      originCountry: item?.originCountry ?? null,
      supplierId: item?.supplierId ?? null,
    },
  });
  const save = useMutation({
    mutationFn: (json: object) =>
      api(item ? `/materials/${item.id}` : '/materials', { method: item ? 'PUT' : 'POST', json }),
    onSuccess: onSaved,
  });
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit((values) => save.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {save.isError && <Alert tone="danger">{messageOf(save.error)}</Alert>}
      <Field label="Nombre" required error={formState.errors.name?.message}>
        {(props) => <Input {...props} {...register('name')} />}
      </Field>
      <Field label="País de origen">
        {(props) => (
          <Select {...props} {...register('originCountry', emptyToNull)}>
            <option value="">Sin indicar</option>
            {countryOptions.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Proveedor">
        {(props) => (
          <Select {...props} {...register('supplierId', emptyToNull)}>
            <option value="">Sin indicar</option>
            {suppliers.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <FormActions onClose={onClose} saving={save.isPending} label="Guardar material" />
    </form>
  );
}

function SupplierForm({
  item,
  onClose,
  onSaved,
}: {
  item: Supplier | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { register, handleSubmit, formState } = useForm<z.input<typeof supplierInputSchema>>({
    resolver: zodResolver(supplierInputSchema),
    defaultValues: {
      name: item?.name ?? '',
      country: item?.country ?? '',
      contactEmail: item?.contactEmail ?? null,
    },
  });
  const { errors } = formState;
  const save = useMutation({
    mutationFn: (json: object) =>
      api(item ? `/suppliers/${item.id}` : '/suppliers', { method: item ? 'PUT' : 'POST', json }),
    onSuccess: onSaved,
  });
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit((values) => save.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {save.isError && <Alert tone="danger">{messageOf(save.error)}</Alert>}
      <Field label="Nombre" required error={errors.name?.message}>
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
        label="Correo de contacto"
        help="Solo visible dentro de tu empresa."
        error={errors.contactEmail?.message}
      >
        {(props) => <Input {...props} type="email" {...register('contactEmail', emptyToNull)} />}
      </Field>
      <FormActions onClose={onClose} saving={save.isPending} label="Guardar proveedor" />
    </form>
  );
}

function FormActions({
  onClose,
  saving,
  label,
}: {
  onClose: () => void;
  saving: boolean;
  label: string;
}) {
  return (
    <DialogActions>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
      <Button type="submit" loading={saving}>
        {label}
      </Button>
    </DialogActions>
  );
}
