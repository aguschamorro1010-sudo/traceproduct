import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox, Field, FileUpload, Input, Select, Textarea } from '@traceproduct/ui';

const meta: Meta<typeof Field> = {
  title: 'Forms/Field',
  component: Field,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Field>;

export const Text: Story = {
  args: {
    label: 'Nombre',
    required: true,
    children: (props) => <Input {...props} defaultValue="Camiseta Luna" />,
  },
};
export const Invalid: Story = {
  args: {
    label: 'SKU',
    help: 'Único en tu empresa.',
    error: 'Ya existe un producto con este SKU.',
    children: (props) => <Input {...props} className="font-mono" defaultValue="LUN-TS-001" />,
  },
};
export const Options: Story = {
  args: {
    label: 'Categoría',
    children: (props) => (
      <Select {...props}>
        <option>Camisetas</option>
        <option>Camisas</option>
      </Select>
    ),
  },
};
export const LongText: Story = {
  args: { label: 'Cuidado', children: (props) => <Textarea {...props} /> },
};
export const Check: Story = {
  render: () => (
    <Checkbox label="Mostrar en el portal" help="Los campos obligatorios siempre se muestran." />
  ),
};
export const Upload: Story = {
  render: () => (
    <FileUpload label="Archivo CSV" accept=".csv" file={null} onSelect={() => undefined} />
  ),
};
