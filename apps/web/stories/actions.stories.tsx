import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, ExternalLink, IconButton } from '@traceproduct/ui';

const meta: Meta<typeof Button> = {
  title: 'Actions/Button',
  component: Button,
  args: { children: 'Guardar cambios' },
};
export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary' } };
export const Danger: Story = { args: { variant: 'danger', children: 'Retirar del portal' } };
export const Loading: Story = { args: { loading: true } };
export const Disabled: Story = { args: { disabled: true } };
export const WithIcon: Story = { args: { icon: 'plus', children: 'Crear producto' } };
export const IconOnly: Story = {
  render: () => <IconButton label="Quitar material" icon="trash" />,
};
export const Link: Story = {
  render: () => <ExternalLink href="https://example.com">Abrir el portal</ExternalLink>,
};
