import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_DIR_BY_MODE = {
  development: 'dist/development',
  staging: 'dist/staging',
  production: 'dist/production',
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isProduction = mode === 'production';
  const enableSourcemap = !isProduction;
  const outDir = OUT_DIR_BY_MODE[mode] || `dist/${mode}`;

  return {
    publicDir: 'public',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into the active mode's dist directory so root-relative URLs
      // resolve cleanly alongside hashed asset imports in every build mode.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, outDir);
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@utils': path.resolve(__dirname, 'src/utils'),
        '@services': path.resolve(__dirname, 'src/services'),
        '@assets': path.resolve(__dirname, 'src/assets'),
      },
    },
    define: {
      __APP_ENV__: JSON.stringify(env.VITE_APP_ENV || mode),
      __APP_VERSION__: JSON.stringify(env.VITE_APP_VERSION || '3.0.0'),
      __API_BASE_URL__: JSON.stringify(env.VITE_API_BASE_URL || ''),
      __BUILD_TIMESTAMP__: JSON.stringify(new Date().toISOString()),
      __SOURCEMAPS_ENABLED__: JSON.stringify(enableSourcemap),
      __BUILD_OUT_DIR__: JSON.stringify(outDir),
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: enableSourcemap,
      assetsInlineLimit: 4096,
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/js/[name]-[hash].js',
          chunkFileNames: 'assets/js/[name]-[hash].js',
          assetFileNames: (assetInfo) => {
            const fileName = assetInfo.name || '';
            if (/\.css$/i.test(fileName)) {
              return 'assets/css/[name]-[hash][extname]';
            }
            if (/\.(png|jpe?g|gif|svg|webp|avif|ico)$/i.test(fileName)) {
              return 'assets/images/[name]-[hash][extname]';
            }
            if (/\.(woff2?|eot|ttf|otf)$/i.test(fileName)) {
              return 'assets/fonts/[name]-[hash][extname]';
            }
            return 'assets/misc/[name]-[hash][extname]';
          },
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react') || id.includes('motion')) {
                return 'vendor-ui';
              }
              return 'vendor-core';
            }
            if (id.includes('/src/utils/')) {
              return 'app-validators';
            }
            if (id.includes('/src/services/')) {
              return 'app-services';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
