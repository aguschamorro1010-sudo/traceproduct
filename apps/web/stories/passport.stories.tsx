import type { Meta, StoryObj } from '@storybook/react-vite';
import { CompositionBand } from '@traceproduct/ui';

const meta: Meta<typeof CompositionBand> = {
  title: 'Passport/CompositionBand',
  component: CompositionBand,
};
export default meta;
type Story = StoryObj<typeof CompositionBand>;

export const TwoFibres: Story = {
  args: {
    large: true,
    shares: [
      { name: 'Algodón', percentage: 80, component: 'Principal' },
      { name: 'Poliéster', percentage: 20, component: 'Principal' },
    ],
  },
};
export const SeveralParts: Story = {
  args: {
    shares: [
      { name: 'Lana', percentage: 70, component: 'Exterior' },
      { name: 'Poliamida', percentage: 27.5, component: 'Exterior' },
      { name: 'Elastano', percentage: 2.5, component: 'Exterior' },
      { name: 'Algodón', percentage: 100, component: 'Forro' },
    ],
  },
};
