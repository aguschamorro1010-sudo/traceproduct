import type { PassportSummary } from '@traceproduct/contracts';
import { EmptyState, PassportBadge, Table } from '@traceproduct/ui';
import Link from 'next/link';
import { formatDateTime } from '@/lib/format';

export function PassportTable({ items }: { items: PassportSummary[] }) {
  if (items.length === 0) {
    return (
      <EmptyState title="Todavía no hay pasaportes">
        Abre un producto del catálogo y crea su primer borrador.
      </EmptyState>
    );
  }
  return (
    <Table caption="Pasaportes">
      <thead>
        <tr>
          <th scope="col">Producto</th>
          <th scope="col">Referencia</th>
          <th scope="col">Estado</th>
          <th scope="col">Versión</th>
          <th scope="col">En el portal</th>
          <th scope="col">Actualizado</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="hover:bg-canvas">
            <th scope="row" className="border-t border-line font-medium">
              <Link
                href={`/passports/${item.id}`}
                className="text-primary-dark underline-offset-4 hover:underline"
              >
                {item.productName}
              </Link>
              <span className="block font-mono text-xs font-normal text-muted">{item.sku}</span>
            </th>
            <td className="font-mono whitespace-nowrap">{item.reference}</td>
            <td>
              <PassportBadge state={item.status} />
            </td>
            <td className="tabular-nums">{item.versionNumber}</td>
            <td className="whitespace-nowrap">
              {item.publishedVersion ? `Versión ${item.publishedVersion}` : 'Sin publicar'}
            </td>
            <td className="whitespace-nowrap text-muted">{formatDateTime(item.updatedAt)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
