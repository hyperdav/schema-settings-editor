import path from 'node:path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@hyperdav/schema-settings-editor-vue': path.resolve(
        __dirname,
        '../../packages/schema-settings-editor-vue/src',
      ),
      '@hyperdav/schema-settings-editor': path.resolve(
        __dirname,
        '../../packages/schema-settings-editor/src',
      ),
    },
    dedupe: ['vue'],
  },
  server: {
    port: 5173,
    fs: {
      allow: [path.resolve(__dirname, '../..')],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5273',
        changeOrigin: true,
      },
    },
  },
});
