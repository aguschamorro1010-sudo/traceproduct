'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Page, Product } from '@traceproduct/contracts';
import { passportStatuses } from '@traceproduct/domain';
import {
  Badge,
  Button,
  buttonClass,
  EmptyState,
  Field,
  IconButton,
  PageHeader,
  Pagination,
  PassportBadge,
  passportStateLabel,
  Select,
  Table,
  useToast,
} from '@traceproduct/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ProductDialog, useCategories } from '@/components/products/product-form';
import { QueryView } from '@/components/query-view';
import { SearchField } from '@/components/search-field';
import { api } from '@/lib/api';
import { countryName, formatDate } from '@/lib/format';
import { useCan } from '@/lib/session';
import { useUrlState } from '@/lib/use-url-state';

export function ProductCatalog() {
  const [parameters, update] = useUrlState();
  const [creating, setCreating] = useState(false);
  const canWrite = useCan('product:write');
  const router = useRouter();
  const toast = useToast();
  const categories = useCategories();
  const get = (key: string) => parameters.get(key) ?? '';
  const view = get('view') === 'cards' ? 'cards' : 'table';

  const request = new URLSearchParams(parameters);
  request.delete('view');
  const query = useQuery({
    queryKey: ['products', request.toString()],
    queryFn: () => api<Page<Product>>(`/products?${request}`),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(get('search') || get('categoryId') || get('passportStatus'));

  return (
    <>
      <PageHeader
        title="Productos"
        actions={
          canWrite && (
            <Button icon="plus" onClick={() => setCreating(true)}>
              Crear producto
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchField
          key={get('search')}
          label="Buscar por nombre o SKU"
          value={get('search')}
          onSearch={(search) => update({ search })}
        />
        <Field label="Categoría" className="w-40">
          {(props) => (
            <Select
              {...props}
              value={get('categoryId')}
              onChange={(event) => update({ categoryId: event.target.value })}
            >
              <option value="">Todas</option>
              {categories.data?.items.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Pasaporte" className="w-40">
          {(props) => (
            <Select
              {...props}
              value={get('passportStatus')}
              onChange={(event) => update({ passportStatus: event.target.value })}
            >
              <option value="">Todos</option>
              <option value="none">Sin pasaporte</option>
              {passportStatuses.map((value) => (
                <option key={value} value={value}>
                  {passportStateLabel(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Ordenar por" className="w-44">
          {(props) => (
            <Select
              {...props}
              value={get('sort')}
              onChange={(event) => update({ sort: event.target.value })}
            >
              <option value="">Más recientes</option>
              <option value="name_asc">Nombre, de la A a la Z</option>
              <option value="name_desc">Nombre, de la Z a la A</option>
              <option value="sku_asc">SKU</option>
            </Select>
          )}
        </Field>
        <div role="group" aria-label="Vista" className="flex">
          <IconButton
            label="Ver como tabla"
            icon="table"
            aria-pressed={view === 'table'}
            className="aria-pressed:bg-line aria-pressed:text-primary-dark"
            onClick={() => update({ view: null, page: get('page') })}
          />
          <IconButton
            label="Ver como tarjetas"
            icon="grid"
            aria-pressed={view === 'cards'}
            className="aria-pressed:bg-line aria-pressed:text-primary-dark"
            onClick={() => update({ view: 'cards', page: get('page') })}
          />
        </div>
      </div>

      <QueryView query={query}>
        {(data) => {
          if (data.items.length === 0) {
            return filtered ? (
              <EmptyState
                title="Ningún producto coincide"
                action={
                  <Button
                    variant="secondary"
                    onClick={() => update({ search: null, categoryId: null, passportStatus: null })}
                  >
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="El catálogo está vacío"
                action={
                  canWrite && (
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => setCreating(true)}>Crear producto</Button>
                      <Link href="/imports" className={buttonClass('secondary')}>
                        Importar un CSV
                      </Link>
                    </div>
                  )
                }
              >
                Crea el primer producto o importa tu catálogo desde un CSV.
              </EmptyState>
            );
          }
          return (
            <div className="flex flex-col gap-4">
              {view === 'table' ? (
                <ProductTable items={data.items} />
              ) : (
                <ProductCards items={data.items} />
              )}
              <Pagination {...data} onChange={(page) => update({ page: String(page) })} />
            </div>
          );
        }}
      </QueryView>
      <ProductDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(product) => {
          toast(`Producto ${product.name} creado.`);
          router.push(`/products/${product.id}`);
        }}
      />
    </>
  );
}

const State = ({ product }: { product: Product }) =>
  product.passport ? (
    <PassportBadge state={product.passport.status} />
  ) : (
    <Badge icon="passport">Sin pasaporte</Badge>
  );

function ProductImage({ product, width }: { product: Product; width: number }) {
  return product.imageUrl ? (
    <img
      src={`${product.imageUrl}&w=${width}`}
      alt=""
      loading="lazy"
      className="size-full object-cover"
    />
  ) : (
    <div className="size-full bg-line" />
  );
}

function ProductTable({ items }: { items: Product[] }) {
  return (
    <Table caption="Productos">
      <thead>
        <tr>
          <th scope="col">Producto</th>
          <th scope="col">SKU</th>
          <th scope="col">Categoría</th>
          <th scope="col">Fabricación</th>
          <th scope="col">Pasaporte</th>
          <th scope="col">Actualizado</th>
        </tr>
      </thead>
      <tbody>
        {items.map((product) => (
          <tr key={product.id} className="hover:bg-canvas">
            <th scope="row" className="border-t border-line font-medium">
              <div className="flex items-center gap-3">
                <div className="size-10 shrink-0 overflow-hidden rounded-control">
                  <ProductImage product={product} width={320} />
                </div>
                <Link
                  href={`/products/${product.id}`}
                  className="text-primary-dark underline-offset-4 hover:underline"
                >
                  {product.name}
                </Link>
              </div>
            </th>
            <td className="font-mono whitespace-nowrap">{product.sku}</td>
            <td>{product.categoryName}</td>
            <td>
              {product.manufacturingCountry
                ? countryName(product.manufacturingCountry)
                : 'Sin indicar'}
            </td>
            <td>
              <State product={product} />
            </td>
            <td className="whitespace-nowrap text-muted">{formatDate(product.updatedAt)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function ProductCards({ items }: { items: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
      {items.map((product) => (
        <li
          key={product.id}
          className="relative overflow-hidden rounded-card border border-line bg-surface hover:border-primary"
        >
          <div className="aspect-[4/3]">
            <ProductImage product={product} width={640} />
          </div>
          <div className="flex flex-col items-start gap-2 p-4">
            <h2 className="text-base">
              <Link href={`/products/${product.id}`} className="after:absolute after:inset-0">
                {product.name}
              </Link>
            </h2>
            <p className="font-mono text-xs text-muted">{product.sku}</p>
            <State product={product} />
          </div>
        </li>
      ))}
    </ul>
  );
}
