/// <reference types="vite/client" />

declare const __APP_ENV__: string;
declare const __APP_VERSION__: string;
declare const __API_BASE_URL__: string;
declare const __BUILD_TIMESTAMP__: string;
declare const __SOURCEMAPS_ENABLED__: boolean;
declare const __BUILD_OUT_DIR__: string;

interface ImportMetaEnv {
  readonly VITE_APP_ENV?: string;
  readonly VITE_APP_TITLE?: string;
  readonly VITE_APP_VERSION?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_STRICT_HTTPS?: string;
  readonly VITE_MAX_TIMEOUT_MS?: string;
  readonly VITE_DEFAULT_RATE_LIMIT?: string;
  readonly VITE_FEATURE_VERBOSE_DIAGNOSTICS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
