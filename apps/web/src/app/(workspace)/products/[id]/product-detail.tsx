'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  variantInputSchema,
  type PassportDetail,
  type ProductDetail,
} from '@traceproduct/contracts';
import {
  Alert,
  Button,
  buttonClass,
  Card,
  CompositionBand,
  Dialog,
  DialogActions,
  Field,
  Input,
  PageHeader,
  PassportBadge,
  Table,
  useToast,
} from '@traceproduct/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ProductDialog } from '@/components/products/product-form';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { countryName } from '@/lib/format';
import { useCan } from '@/lib/session';

export function ProductDetailView({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ['products', 'detail', id],
    queryFn: () => api<ProductDetail>(`/products/${id}`),
  });
  return <QueryView query={query}>{(product) => <Detail product={product} />}</QueryView>;
}

function Detail({ product }: { product: ProductDetail }) {
  const canWrite = useCan('product:write');
  const [dialog, setDialog] = useState<'edit' | 'variant' | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();
  const update = (saved: ProductDetail, message: string) => {
    queryClient.setQueryData(['products', 'detail', saved.id], saved);
    setDialog(null);
    toast(message);
  };
  const suppliers = [...new Set(product.materials.flatMap((item) => item.supplierName ?? []))];

  return (
    <>
      <PageHeader
        title={product.name}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{product.sku}</span>
            <span>{product.categoryName}</span>
            {product.passport && <PassportBadge state={product.passport.status} />}
          </span>
        }
        actions={
          canWrite && (
            <Button variant="secondary" icon="edit" onClick={() => setDialog('edit')}>
              Editar producto
            </Button>
          )
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <ProductPhoto product={product} canWrite={canWrite} onSaved={update} />
          <PassportCard product={product} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Información">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">País de fabricación</dt>
                <dd>
                  {product.manufacturingCountry
                    ? countryName(product.manufacturingCountry)
                    : 'Sin indicar'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Proveedores de los materiales</dt>
                <dd>{suppliers.length ? suppliers.join(', ') : 'Sin indicar'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted">Descripción interna</dt>
                <dd>{product.description || 'Sin descripción'}</dd>
              </div>
            </dl>
          </Card>
          <Card
            title="Composición"
            description="Se actualiza al importar el producto o al publicar su pasaporte."
          >
            {product.materials.length ? (
              <CompositionBand
                shares={product.materials.map(({ name, percentage, component }) => ({
                  name,
                  component,
                  percentage: Number(percentage),
                }))}
              />
            ) : (
              <p className="text-sm text-muted">
                Todavía no hay materiales. Complétalos en el editor del pasaporte.
              </p>
            )}
          </Card>
          <Card
            title="Variantes y lotes"
            action={
              canWrite && (
                <Button variant="secondary" small icon="plus" onClick={() => setDialog('variant')}>
                  Agregar variante
                </Button>
              )
            }
          >
            {product.variants.length ? (
              <Table caption="Variantes y lotes">
                <thead>
                  <tr>
                    <th scope="col">SKU de variante</th>
                    <th scope="col">Color</th>
                    <th scope="col">Talla</th>
                    <th scope="col">Lotes</th>
                  </tr>
                </thead>
                <tbody>
                  {product.variants.map((variant) => (
                    <tr key={variant.id}>
                      <td className="font-mono">{variant.variantSku}</td>
                      <td>{variant.color}</td>
                      <td>{variant.size}</td>
                      <td className="font-mono">
                        {variant.batches.map((batch) => batch.batchNumber).join(', ') || (
                          <span className="font-sans text-muted">Sin lotes</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-muted">Este producto no tiene variantes.</p>
            )}
          </Card>
        </div>
      </div>
      <ProductDialog
        open={dialog === 'edit'}
        product={product}
        onClose={() => setDialog(null)}
        onSaved={(saved) => update(saved, 'Producto guardado.')}
      />
      <Dialog open={dialog === 'variant'} title="Agregar variante" onClose={() => setDialog(null)}>
        <VariantForm
          product={product}
          onClose={() => setDialog(null)}
          onSaved={(saved) => update(saved, 'Variante agregada.')}
        />
      </Dialog>
    </>
  );
}

function ProductPhoto({
  product,
  canWrite,
  onSaved,
}: {
  product: ProductDetail;
  canWrite: boolean;
  onSaved: (product: ProductDetail, message: string) => void;
}) {
  const id = useId();
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api<ProductDetail>(`/products/${product.id}/image`, { form });
    },
    onSuccess: (saved) => onSaved(saved, 'Imagen actualizada.'),
  });
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      {product.imageUrl ? (
        <img
          src={`${product.imageUrl}&w=640`}
          alt={product.name}
          width={640}
          height={640}
          className="aspect-square w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-line/60 text-sm text-muted">
          Sin imagen
        </div>
      )}
      {canWrite && (
        <div className="flex flex-col gap-2 border-t border-line p-4">
          {upload.isError && <Alert tone="danger">{messageOf(upload.error)}</Alert>}
          <label htmlFor={id} className="text-sm font-medium">
            {product.imageUrl ? 'Cambiar imagen' : 'Subir imagen'}
          </label>
          <input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = '';
            }}
            className="w-full text-sm file:mr-3 file:h-8 file:cursor-pointer file:rounded-control file:border file:border-solid file:border-control file:bg-surface file:px-3"
          />
          <p role="status" className="text-sm text-muted">
            {upload.isPending ? 'Subiendo imagen' : 'JPG, PNG o WebP, hasta 8 MB.'}
          </p>
        </div>
      )}
    </div>
  );
}

function PassportCard({ product }: { product: ProductDetail }) {
  const canEdit = useCan('passport:edit');
  const router = useRouter();
  const create = useMutation({
    mutationFn: () => api<PassportDetail>('/passports', { json: { productId: product.id } }),
    onSuccess: ({ id }) => router.push(`/passports/${id}`),
  });
  const { passport } = product;
  return (
    <Card title="Pasaporte digital">
      <div className="flex flex-col items-start gap-4 text-sm">
        {create.isError && <Alert tone="danger">{messageOf(create.error)}</Alert>}
        {passport ? (
          <>
            <p>
              <span className="font-mono">{passport.reference}</span>, versión{' '}
              {passport.versionNumber}.{' '}
              {passport.publishedVersion
                ? `El portal muestra la versión ${passport.publishedVersion}.`
                : 'Aún no está en el portal.'}
            </p>
            <Link href={`/passports/${passport.id}`} className={buttonClass('primary')}>
              Abrir pasaporte
            </Link>
          </>
        ) : (
          <>
            <p className="text-muted">Este producto todavía no tiene pasaporte.</p>
            {canEdit && (
              <Button loading={create.isPending} onClick={() => create.mutate()}>
                Crear pasaporte
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

type VariantValues = z.input<typeof variantInputSchema>;

function VariantForm({
  product,
  onClose,
  onSaved,
}: {
  product: ProductDetail;
  onClose: () => void;
  onSaved: (product: ProductDetail) => void;
}) {
  const { register, handleSubmit, formState } = useForm<VariantValues>({
    resolver: zodResolver(variantInputSchema),
    defaultValues: { color: '', size: '', variantSku: `${product.sku}-` },
  });
  const { errors } = formState;
  const save = useMutation({
    mutationFn: (json: VariantValues) =>
      api<ProductDetail>(`/products/${product.id}/variants`, { json }),
    onSuccess: onSaved,
  });
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit((values) => save.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {save.isError && <Alert tone="danger">{messageOf(save.error)}</Alert>}
      <Field label="Color" required error={errors.color?.message}>
        {(props) => <Input {...props} {...register('color')} />}
      </Field>
      <Field label="Talla" required error={errors.size?.message}>
        {(props) => <Input {...props} {...register('size')} />}
      </Field>
      <Field label="SKU de variante" required error={errors.variantSku?.message}>
        {(props) => <Input {...props} className="font-mono" {...register('variantSku')} />}
      </Field>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Agregar variante
        </Button>
      </DialogActions>
    </form>
  );
}
