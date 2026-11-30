import { defineConfig } from '@rslib/core';
import { pluginReact } from '@rsbuild/plugin-react';

export default defineConfig({
  lib: [
    {
      id: 'host',
      source: {
        entry: {
          index: './src/host/index.ts',
          preset: './src/host/preset.ts',
        },
      },
      format: 'esm',
      syntax: 'es2022',
      dts: true,
      output: {
        target: 'node',
        distPath: {
          root: './dist/host',
        },
        externals: [
          /^@deepseek-ai\//,
          'zod',
        ],
      },
    },
    {
      id: 'client',
      source: {
        entry: {
          index: './src/client/index.ts',
        },
      },
      plugins: [pluginReact()],
      format: 'cjs',
      autoExtension: false,
      syntax: 'es2020',
      dts: true,
      output: {
        target: 'web',
        autoExternal: false,
        distPath: {
          root: './dist/client',
        },
        minify: false,
        externals: [
          'react',
          'react-dom',
          'react-dom/client',
          'react/jsx-runtime',
          /^@deepseek-ai\//,
        ],
      },
      tools: {
        rspack: {
          output: {
            library: {
              type: 'commonjs2',
            },
          },
          optimization: {
            splitChunks: false,
            runtimeChunk: false,
          },
          module: {
            parser: {
              javascript: {
                dynamicImportMode: 'eager',
              },
            },
          },
          plugins: [
            {
              apply(compiler) {
                compiler.hooks.normalModuleFactory.tap('StripNodePrefix', (nmf) => {
                  nmf.hooks.beforeResolve.tap('StripNodePrefix', (resolveData) => {
                    if (resolveData.request.startsWith('node:')) {
                      resolveData.request = resolveData.request.slice(5);
                    }
                  });
                });
              },
            },
          ],
          resolve: {
            fallback: {
              fs: false,
              path: false,
              https: false,
              http: false,
              stream: false,
              zlib: false,
              sizeof: false,
            },
          },
        },
      },
    },
  ],
});
