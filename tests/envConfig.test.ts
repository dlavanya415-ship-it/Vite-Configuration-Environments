import { beforeEach, describe, expect, it } from 'vitest';
import {
  getEnvironmentComparisonMatrix,
  normalizeEnvironment,
  parseBooleanFlag,
  parsePositiveInt,
  resolveEnvironmentPolicy,
} from '@services/envConfig';
import {
  clearStoredManifests,
  loadStoredManifests,
  saveStoredManifests,
} from '@services/manifestStorage';
import { computeSha256Hex } from '@utils/checksum';

describe('Vite compile-time define globals & environment configuration', () => {
  it('injects Vite define globals from vite.config.js during test runs', () => {
    expect(typeof __APP_ENV__).toBe('string');
    expect(typeof __APP_VERSION__).toBe('string');
    expect(typeof __BUILD_OUT_DIR__).toBe('string');
    expect(typeof __SOURCEMAPS_ENABLED__).toBe('boolean');
    expect(typeof __BUILD_TIMESTAMP__).toBe('string');
  });

  it('normalizes compile environment names with safe development fallback', () => {
    expect(normalizeEnvironment('production')).toBe('production');
    expect(normalizeEnvironment(' STAGING ')).toBe('staging');
    expect(normalizeEnvironment('development')).toBe('development');
    expect(normalizeEnvironment('unknown-mode')).toBe('development');
    expect(normalizeEnvironment(undefined)).toBe('development');
  });

  it('parses boolean flags and positive integers strictly', () => {
    expect(parseBooleanFlag('true', false)).toBe(true);
    expect(parseBooleanFlag('1', false)).toBe(true);
    expect(parseBooleanFlag('false', true)).toBe(false);
    expect(parseBooleanFlag('0', true)).toBe(false);
    expect(parseBooleanFlag('invalid', true)).toBe(true);

    expect(parsePositiveInt('15000', 10000)).toBe(15000);
    expect(parsePositiveInt('0', 10000)).toBe(10000);
    expect(parsePositiveInt('-5', 10000)).toBe(10000);
    expect(parsePositiveInt('abc', 10000)).toBe(10000);
  });

  it('resolves environment policies accurately across development, staging, and production', () => {
    const devPolicy = resolveEnvironmentPolicy({
      viteEnv: {
        MODE: 'development',
        DEV: true,
        PROD: false,
        VITE_APP_ENV: 'development',
        VITE_APP_VERSION: '3.0.0-dev',
        VITE_STRICT_HTTPS: 'false',
        VITE_MAX_TIMEOUT_MS: '30000',
        VITE_DEFAULT_RATE_LIMIT: '120',
      },
      globals: {
        sourcemapsEnabled: true,
        buildOutDir: 'dist/development',
      },
    });

    expect(devPolicy.env).toBe('development');
    expect(devPolicy.strictHttps).toBe(false);
    expect(devPolicy.maxTimeoutMs).toBe(30000);
    expect(devPolicy.sourcemapsEnabled).toBe(true);
    expect(devPolicy.buildOutDir).toBe('dist/development');

    const stagingPolicy = resolveEnvironmentPolicy({
      viteEnv: {
        MODE: 'staging',
        DEV: false,
        PROD: false,
        VITE_APP_ENV: 'staging',
        VITE_APP_VERSION: '3.0.0-rc.1',
        VITE_STRICT_HTTPS: 'true',
        VITE_MAX_TIMEOUT_MS: '15000',
        VITE_DEFAULT_RATE_LIMIT: '600',
      },
      globals: {
        sourcemapsEnabled: true,
        buildOutDir: 'dist/staging',
      },
    });

    expect(stagingPolicy.env).toBe('staging');
    expect(stagingPolicy.strictHttps).toBe(true);
    expect(stagingPolicy.maxTimeoutMs).toBe(15000);
    expect(stagingPolicy.sourcemapsEnabled).toBe(true);
    expect(stagingPolicy.buildOutDir).toBe('dist/staging');

    const prodPolicy = resolveEnvironmentPolicy({
      viteEnv: {
        MODE: 'production',
        DEV: false,
        PROD: true,
        VITE_APP_ENV: 'production',
        VITE_APP_VERSION: '3.0.0',
        VITE_STRICT_HTTPS: 'true',
        VITE_MAX_TIMEOUT_MS: '10000',
        VITE_DEFAULT_RATE_LIMIT: '1200',
      },
      globals: {
        sourcemapsEnabled: false,
        buildOutDir: 'dist/production',
      },
    });

    expect(prodPolicy.env).toBe('production');
    expect(prodPolicy.strictHttps).toBe(true);
    expect(prodPolicy.maxTimeoutMs).toBe(10000);
    expect(prodPolicy.sourcemapsEnabled).toBe(false);
    expect(prodPolicy.buildOutDir).toBe('dist/production');
  });

  it('provides a complete 3-environment comparison matrix', () => {
    const matrix = getEnvironmentComparisonMatrix();
    expect(matrix.map((row) => row.env)).toEqual(['development', 'staging', 'production']);
    expect(matrix.map((row) => row.outDir)).toEqual([
      'dist/development',
      'dist/staging',
      'dist/production',
    ]);
    expect(matrix.map((row) => row.sourcemaps)).toEqual([true, true, false]);
  });
});

describe('computeSha256Hex and manifestStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('computes standard 64-char SHA-256 hex digests deterministically', async () => {
    const emptyDigest = await computeSha256Hex('');
    expect(emptyDigest).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );

    const testDigest = await computeSha256Hex('test');
    expect(testDigest).toBe(
      '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
    );
  });

  it('saves, loads, and clears release manifests safely in localStorage', () => {
    expect(loadStoredManifests()).toEqual([]);

    saveStoredManifests([
      {
        id: 'api-1',
        targetEnv: 'staging',
        serviceName: 'billing-webhook-api',
        version: '2.4.0-rc.1',
        endpointUrl: 'https://staging.example.com',
        port: 8443,
        timeoutMs: 8000,
        rateLimitRpm: 600,
        ownerEmail: 'sre@example.com',
        checksumSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        releaseNotes: 'Initial soak test',
        validatedAt: '2026-12-08T00:00:00.000Z',
      },
    ]);

    const loaded = loadStoredManifests();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].serviceName).toBe('billing-webhook-api');

    clearStoredManifests();
    expect(loadStoredManifests()).toEqual([]);
  });

  it('recovers cleanly if localStorage contains corrupted JSON', () => {
    window.localStorage.setItem('deploygate.release_manifests.v3', '{corrupted-json');
    expect(loadStoredManifests()).toEqual([]);
  });
});
