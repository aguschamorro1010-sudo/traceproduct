import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Alert,
  Button,
  EmptyState,
  LoadingBlock,
  PassportBadge,
  ProgressBar,
  ToastProvider,
  useToast,
} from '@traceproduct/ui';

const meta: Meta = { title: 'Feedback/States' };
export default meta;
type Story = StoryObj;

export const PassportStates: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['draft', 'in_review', 'approved', 'published', 'archived'] as const).map((state) => (
        <PassportBadge key={state} state={state} />
      ))}
    </div>
  ),
};
export const Alerts: Story = {
  render: () => (
    <div className="flex max-w-2xl flex-col gap-3">
      <Alert tone="info">El QR abre siempre la versión vigente.</Alert>
      <Alert tone="success" title="Pasaporte publicado" />
      <Alert tone="warning" title="Llamadas en pausa">
        Próximo intento a las 10:45.
      </Alert>
      <Alert
        tone="danger"
        title="No se pudo cargar la información"
        action={
          <Button small variant="secondary">
            Reintentar
          </Button>
        }
      />
    </div>
  ),
};
export const Progress: Story = {
  render: () => <ProgressBar label="Filas procesadas" value={32} max={50} />,
};
export const Empty: Story = {
  render: () => (
    <EmptyState
      title="Ningún producto coincide"
      action={<Button variant="secondary">Limpiar filtros</Button>}
    />
  ),
};
export const Loading: Story = { render: () => <LoadingBlock /> };

function ToastExample() {
  const toast = useToast();
  return <Button onClick={() => toast('Producto guardado.')}>Mostrar aviso</Button>;
}
export const Toast: Story = {
  render: () => (
    <ToastProvider>
      <ToastExample />
    </ToastProvider>
  ),
};
