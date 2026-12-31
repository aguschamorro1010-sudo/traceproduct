'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Page, PassportSummary } from '@traceproduct/contracts';
import { passportStatuses } from '@traceproduct/domain';
import {
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  passportStateLabel,
  Select,
} from '@traceproduct/ui';
import { PassportTable } from '@/components/passport-table';
import { QueryView } from '@/components/query-view';
import { SearchField } from '@/components/search-field';
import { api } from '@/lib/api';
import { useUrlState } from '@/lib/use-url-state';

export function PassportList() {
  const [parameters, update] = useUrlState();
  const status = parameters.get('status') ?? '';
  const search = parameters.get('search') ?? '';
  const query = useQuery({
    queryKey: ['passports', parameters.toString()],
    queryFn: () => api<Page<PassportSummary>>(`/passports?${parameters}`),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(status || search);
  return (
    <>
      <PageHeader
        title="Pasaportes"
        description="Cada pasaporte guarda sus versiones. Lo publicado no cambia hasta que publicas una versión nueva."
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchField
          key={search}
          label="Buscar por producto, SKU o referencia"
          value={search}
          onSearch={(value) => update({ search: value })}
        />
        <Field label="Estado" className="w-44">
          {(props) => (
            <Select
              {...props}
              value={status}
              onChange={(event) => update({ status: event.target.value })}
            >
              <option value="">Todos</option>
              {passportStatuses.map((value) => (
                <option key={value} value={value}>
                  {passportStateLabel(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <QueryView query={query}>
        {(data) =>
          data.items.length === 0 && filtered ? (
            <EmptyState
              title="Ningún pasaporte coincide"
              action={
                <Button variant="secondary" onClick={() => update({ status: null, search: null })}>
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-4">
              <PassportTable items={data.items} />
              <Pagination {...data} onChange={(page) => update({ page: String(page) })} />
            </div>
          )
        }
      </QueryView>
    </>
  );
}
