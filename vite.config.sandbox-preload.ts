import { resolve } from 'path';

import { type UserConfigFn } from 'vite';

import { folders, title, version } from './config/index.js';

// Preload of every product webview. Built as a separate cjs lib
// (sandbox-preload.cjs) exactly like the main preload. It must stay one file:
// a sandboxed preload cannot load chunks.
const config: UserConfigFn = async ({ mode }) => {
  const { defineConfig } = await import('vite');
  // @ts-expect-error Broken types
  const { default: target } = await import('vite-plugin-target');

  return defineConfig({
    mode,
    cacheDir: resolve(folders.cache, 'vite-sandbox-preload'),
    define: {
      'process.env.PRODUCT_NAME': JSON.stringify(title),
      'process.env.VERSION': JSON.stringify(version),
      'process.env.LOGGER': JSON.stringify(process.env['LOGGER']),
    },
    resolve: {
      tsconfigPaths: true,
    },
    build: {
      outDir: folders.devBuild,
      emptyOutDir: false,
      lib: {
        entry: folders.entrypoint.sandboxPreload,
        fileName: () => 'sandbox-preload.cjs',
        formats: ['cjs'],
      },
      rolldownOptions: {
        output: {
          globals: {
            process: 'process',
          },
        },
      },
    },
    plugins: [target({ 'electron-preload': {} })],
  });
};

export default config;
