import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Button,
  Card,
  Dialog,
  DialogActions,
  PageHeader,
  Pagination,
  Steps,
  Table,
  Tabs,
} from '@traceproduct/ui';
import { useState } from 'react';

const meta: Meta = { title: 'Layout/Structure' };
export default meta;
type Story = StoryObj;

export const Header: Story = {
  render: () => (
    <PageHeader title="Productos" actions={<Button icon="plus">Crear producto</Button>} />
  ),
};
export const CardWithText: Story = {
  render: () => (
    <Card title="Composición" description="Se actualiza al publicar.">
      Contenido
    </Card>
  ),
};
export const DataTable: Story = {
  render: () => (
    <Table caption="Productos">
      <thead>
        <tr>
          <th scope="col">Producto</th>
          <th scope="col">SKU</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Camiseta Luna</td>
          <td className="font-mono">LUN-TS-001</td>
        </tr>
      </tbody>
    </Table>
  ),
};

function PaginationExample() {
  const [page, setPage] = useState(1);
  return <Pagination page={page} pageSize={20} total={48} onChange={setPage} />;
}
export const Pages: Story = { render: () => <PaginationExample /> };

const tabs = [
  { value: 'edit', label: 'Editar' },
  { value: 'preview', label: 'Vista previa' },
] as const;
function TabsExample() {
  const [value, setValue] = useState<(typeof tabs)[number]['value']>('edit');
  return (
    <Tabs label="Modo" tabs={tabs} value={value} onChange={setValue}>
      {value === 'edit' ? 'Formulario' : 'Portal'}
    </Tabs>
  );
}
export const TabList: Story = { render: () => <TabsExample /> };

function DialogExample({ side }: { side: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Abrir</Button>
      <Dialog open={open} side={side} title="Solicitar cambios" onClose={() => setOpen(false)}>
        <p>Quien edita verá tu nota.</p>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Entendido</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
export const Modal: Story = { render: () => <DialogExample side={false} /> };
export const SidePanel: Story = { render: () => <DialogExample side /> };
export const PassportSteps: Story = {
  render: () => (
    <Steps
      label="Estado de la versión"
      steps={['Borrador', 'En revisión', 'Aprobado', 'Publicado']}
      current={1}
    />
  ),
};
