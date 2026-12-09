export type CompileEnvironment = 'development' | 'staging' | 'production';

export interface EnvironmentPolicy {
  env: CompileEnvironment;
  appTitle: string;
  appVersion: string;
  apiBaseUrl: string;
  strictHttps: boolean;
  maxTimeoutMs: number;
  defaultRateLimitRpm: number;
  verboseDiagnostics: boolean;
  sourcemapsEnabled: boolean;
  buildOutDir: string;
  buildTimestamp: string;
  viteMode: string;
  isDevRuntime: boolean;
  isProdRuntime: boolean;
}

const VALID_ENVS: ReadonlySet<string> = new Set([
  'development',
  'staging',
  'production',
]);

export function normalizeEnvironment(rawEnv?: string): CompileEnvironment {
  const normalized = (rawEnv ?? '').trim().toLowerCase();
  if (VALID_ENVS.has(normalized)) {
    return normalized as CompileEnvironment;
  }
  return 'development';
}

export function parseBooleanFlag(rawValue: string | boolean | undefined, fallback: boolean): boolean {
  if (typeof rawValue === 'boolean') {
    return rawValue;
  }
  if (typeof rawValue !== 'string') {
    return fallback;
  }
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  return fallback;
}

export function parsePositiveInt(rawValue: string | number | undefined, fallback: number): number {
  if (typeof rawValue === 'number') {
    return Number.isInteger(rawValue) && rawValue > 0 ? rawValue : fallback;
  }
  if (typeof rawValue !== 'string' || rawValue.trim() === '') {
    return fallback;
  }
  const parsed = Number(rawValue.trim());
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export interface RuntimeEnvSource {
  viteEnv?: Record<string, string | boolean | undefined>;
  globals?: {
    appEnv?: string;
    appVersion?: string;
    apiBaseUrl?: string;
    buildTimestamp?: string;
    sourcemapsEnabled?: boolean;
    buildOutDir?: string;
  };
}

/**
 * Resolves the active environment policy from Vite `import.meta.env` and
 * compile-time `define` globals, with deterministic fallbacks for unit tests.
 */
export function resolveEnvironmentPolicy(source?: RuntimeEnvSource): EnvironmentPolicy {
  const metaEnv = source?.viteEnv ?? (import.meta.env as Record<string, string | boolean | undefined>);

  const globalAppEnv =
    source?.globals?.appEnv ??
    (typeof __APP_ENV__ !== 'undefined' ? __APP_ENV__ : undefined);
  const globalAppVersion =
    source?.globals?.appVersion ??
    (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : undefined);
  const globalApiBaseUrl =
    source?.globals?.apiBaseUrl ??
    (typeof __API_BASE_URL__ !== 'undefined' ? __API_BASE_URL__ : undefined);
  const globalBuildTimestamp =
    source?.globals?.buildTimestamp ??
    (typeof __BUILD_TIMESTAMP__ !== 'undefined' ? __BUILD_TIMESTAMP__ : new Date().toISOString());
  const globalSourcemaps =
    source?.globals?.sourcemapsEnabled ??
    (typeof __SOURCEMAPS_ENABLED__ !== 'undefined' ? __SOURCEMAPS_ENABLED__ : true);
  const globalBuildOutDir =
    source?.globals?.buildOutDir ??
    (typeof __BUILD_OUT_DIR__ !== 'undefined' ? __BUILD_OUT_DIR__ : 'dist/development');

  const env = normalizeEnvironment(
    String(metaEnv.VITE_APP_ENV ?? globalAppEnv ?? metaEnv.MODE ?? 'development')
  );

  const defaultStrictHttps = env !== 'development';
  const defaultMaxTimeout = env === 'production' ? 10000 : env === 'staging' ? 15000 : 30000;
  const defaultRateLimit = env === 'production' ? 1200 : env === 'staging' ? 600 : 120;

  return {
    env,
    appTitle: String(metaEnv.VITE_APP_TITLE ?? 'DeployGate Release Studio'),
    appVersion: String(metaEnv.VITE_APP_VERSION ?? globalAppVersion ?? '3.0.0'),
    apiBaseUrl: String(
      metaEnv.VITE_API_BASE_URL ?? globalApiBaseUrl ?? 'http://localhost:3000/api'
    ),
    strictHttps: parseBooleanFlag(
      metaEnv.VITE_STRICT_HTTPS as string | boolean | undefined,
      defaultStrictHttps
    ),
    maxTimeoutMs: parsePositiveInt(
      metaEnv.VITE_MAX_TIMEOUT_MS as string | number | undefined,
      defaultMaxTimeout
    ),
    defaultRateLimitRpm: parsePositiveInt(
      metaEnv.VITE_DEFAULT_RATE_LIMIT as string | number | undefined,
      defaultRateLimit
    ),
    verboseDiagnostics: parseBooleanFlag(
      metaEnv.VITE_FEATURE_VERBOSE_DIAGNOSTICS as string | boolean | undefined,
      env !== 'production'
    ),
    sourcemapsEnabled: Boolean(globalSourcemaps),
    buildOutDir: String(globalBuildOutDir),
    buildTimestamp: String(globalBuildTimestamp),
    viteMode: String(metaEnv.MODE ?? env),
    isDevRuntime: Boolean(metaEnv.DEV ?? env === 'development'),
    isProdRuntime: Boolean(metaEnv.PROD ?? env === 'production'),
  };
}

/**
 * Returns reference policies for all 3 compile targets so operators can compare
 * validation rules across development, staging, and production.
 */
export function getEnvironmentComparisonMatrix(): Array<{
  env: CompileEnvironment;
  outDir: string;
  sourcemaps: boolean;
  strictHttps: boolean;
  maxTimeoutMs: number;
  defaultRateLimitRpm: number;
}> {
  return [
    {
      env: 'development',
      outDir: 'dist/development',
      sourcemaps: true,
      strictHttps: false,
      maxTimeoutMs: 30000,
      defaultRateLimitRpm: 120,
    },
    {
      env: 'staging',
      outDir: 'dist/staging',
      sourcemaps: true,
      strictHttps: true,
      maxTimeoutMs: 15000,
      defaultRateLimitRpm: 600,
    },
    {
      env: 'production',
      outDir: 'dist/production',
      sourcemaps: false,
      strictHttps: true,
      maxTimeoutMs: 10000,
      defaultRateLimitRpm: 1200,
    },
  ];
}
