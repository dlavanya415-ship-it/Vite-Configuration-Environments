import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default defineConfig((env) =>
  mergeConfig(
    typeof viteConfig === 'function' ? viteConfig(env) : viteConfig,
    defineConfig({
      test: {
        environment: 'jsdom',
        globals: true,
        include: ['tests/**/*.test.{js,ts,tsx}'],
      },
    })
  )
);
