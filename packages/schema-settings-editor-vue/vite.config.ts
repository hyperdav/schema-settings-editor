import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'SchemaSettingsEditorVue',
      fileName: 'schema-settings-editor-vue',
      formats: ['es'],
    },
    rollupOptions: {
      external: ['vue', '@hyperdav/schema-settings-editor'],
    },
  },
});
