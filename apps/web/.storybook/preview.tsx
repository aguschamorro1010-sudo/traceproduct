import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import '@fontsource/ibm-plex-mono/latin-400.css';
import type { Preview } from '@storybook/react-vite';
import '../src/app/globals.css';

const preview: Preview = {
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div lang="es" className="bg-canvas p-6 text-ink">
        <Story />
      </div>
    ),
  ],
};
export default preview;
