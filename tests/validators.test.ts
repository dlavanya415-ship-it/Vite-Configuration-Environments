import { describe, expect, it } from 'vitest';
import {
  PORT_MAX,
  PORT_MIN,
  RATE_LIMIT_MAX_RPM,
  RATE_LIMIT_MIN_RPM,
  RELEASE_NOTES_MAX_LEN,
  ReleasePayloadInput,
  SERVICE_NAME_MAX_LEN,
  SERVICE_NAME_MIN_LEN,
  TIMEOUT_MIN_MS,
  validateChecksumSha256,
  validateEndpointUrl,
  validateOwnerEmail,
  validatePort,
  validateRateLimitRpm,
  validateReleaseNotes,
  validateReleasePayload,
  validateSemver,
  validateServiceName,
  validateTimeoutMs,
} from '@utils/validators';

const VALID_SHA256 = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

function makeValidInput(overrides: Partial<ReleasePayloadInput> = {}): ReleasePayloadInput {
  return {
    serviceName: 'billing-webhook-api',
    version: '2.4.0-rc.1',
    endpointUrl: 'https://staging-billing.deploygate.example.com/v2',
    port: '8443',
    timeoutMs: '5000',
    rateLimitRpm: '600',
    ownerEmail: 'release-eng@deploygate.example.com',
    checksumSha256: VALID_SHA256,
    releaseNotes: 'Soak test for retry backoff.',
    ...overrides,
  };
}

describe('validateReleasePayload (full payload)', () => {
  it('accepts a valid production payload and normalizes/sanitizes fields', () => {
    const input = makeValidInput({
      serviceName: '  auth-edge-gateway  ',
      version: ' 3.1.2 ',
      checksumSha256: VALID_SHA256.toUpperCase(),
      releaseNotes: '  Production rollout  ',
    });

    const result = validateReleasePayload(input, {
      targetEnv: 'production',
      strictHttps: true,
      maxTimeoutMs: 10000,
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.sanitized).toEqual({
      serviceName: 'auth-edge-gateway',
      version: '3.1.2',
      endpointUrl: 'https://staging-billing.deploygate.example.com/v2',
      port: 8443,
      timeoutMs: 5000,
      rateLimitRpm: 600,
      ownerEmail: 'release-eng@deploygate.example.com',
      checksumSha256: VALID_SHA256,
      releaseNotes: 'Production rollout',
    });
  });

  it('collects clear per-field errors when multiple fields are invalid', () => {
    const result = validateReleasePayload(
      {
        serviceName: 'A',
        version: 'v1.0',
        endpointUrl: 'http://localhost:3000',
        port: '80',
        timeoutMs: '200',
        rateLimitRpm: '2',
        ownerEmail: 'invalid-email',
        checksumSha256: 'abc',
        releaseNotes: 'x'.repeat(RELEASE_NOTES_MAX_LEN + 1),
      },
      {
        targetEnv: 'production',
        strictHttps: true,
        maxTimeoutMs: 10000,
      }
    );

    expect(result.valid).toBe(false);
    expect(result.sanitized).toBeUndefined();
    expect(Object.keys(result.errors)).toHaveLength(9);
  });
});

describe('validateServiceName', () => {
  it('accepts exact min and max length boundaries', () => {
    expect(validateServiceName('a'.repeat(SERVICE_NAME_MIN_LEN))).toBeNull();
    expect(validateServiceName('a'.repeat(SERVICE_NAME_MAX_LEN))).toBeNull();
    expect(validateServiceName('api-v2-edge')).toBeNull();
  });

  it('rejects empty, out-of-bounds, uppercase, leading digit, and invalid hyphens', () => {
    expect(validateServiceName('   ')).toMatch(/required/i);
    expect(validateServiceName('ab')).toMatch(/at least 3/i);
    expect(validateServiceName('a'.repeat(SERVICE_NAME_MAX_LEN + 1))).toMatch(/not exceed 48/i);
    expect(validateServiceName('BillingApi')).toMatch(/lowercase/i);
    expect(validateServiceName('1service')).toMatch(/start with a lowercase letter/i);
    expect(validateServiceName('-service')).toMatch(/start or end with a hyphen/i);
    expect(validateServiceName('service-')).toMatch(/start or end with a hyphen/i);
    expect(validateServiceName('my--service')).toMatch(/consecutive hyphens/i);
    expect(validateServiceName('my_service')).toMatch(/only contain/i);
  });
});

describe('validateSemver', () => {
  it('accepts valid SemVer releases, prereleases, and build metadata', () => {
    expect(validateSemver('0.0.1')).toBeNull();
    expect(validateSemver('3.1.2')).toBeNull();
    expect(validateSemver('2.4.0-rc.1')).toBeNull();
    expect(validateSemver('1.0.0+build.42')).toBeNull();
  });

  it('rejects empty, leading v prefix, leading zeros, and incomplete versions', () => {
    expect(validateSemver('')).toMatch(/required/i);
    expect(validateSemver('v1.0.0')).toMatch(/leading "v"/i);
    expect(validateSemver('01.0.0')).toMatch(/without leading zeros/i);
    expect(validateSemver('1.2')).toMatch(/SemVer format/i);
  });
});

describe('validateEndpointUrl', () => {
  it('allows http:// in development but enforces https:// in staging and production', () => {
    expect(
      validateEndpointUrl('http://localhost:8080/health', {
        targetEnv: 'development',
        strictHttps: false,
      })
    ).toBeNull();

    expect(
      validateEndpointUrl('http://localhost:8080/health', {
        targetEnv: 'staging',
        strictHttps: true,
      })
    ).toMatch(/HTTPS is required/i);

    expect(
      validateEndpointUrl('https://api.deploygate.example.com/v3', {
        targetEnv: 'production',
        strictHttps: true,
      })
    ).toBeNull();
  });

  it('rejects non-http protocols, whitespace, and malformed URLs', () => {
    expect(validateEndpointUrl('', { targetEnv: 'production', strictHttps: true })).toMatch(
      /required/i
    );
    expect(
      validateEndpointUrl('https://api.example.com/v1 test', {
        targetEnv: 'production',
        strictHttps: true,
      })
    ).toMatch(/whitespace/i);
    expect(
      validateEndpointUrl('ftp://files.example.com', {
        targetEnv: 'development',
        strictHttps: false,
      })
    ).toMatch(/http:\/\/ or https:\/\//i);
    expect(
      validateEndpointUrl('not-a-valid-url', {
        targetEnv: 'development',
        strictHttps: false,
      })
    ).toMatch(/valid absolute URL/i);
  });
});

describe('validatePort', () => {
  it('accepts inclusive boundaries 1024 and 65535', () => {
    expect(validatePort(PORT_MIN)).toBeNull();
    expect(validatePort(PORT_MAX)).toBeNull();
    expect(validatePort('8443')).toBeNull();
  });

  it('rejects privileged ports, overflow ports, and non-integers', () => {
    expect(validatePort(PORT_MIN - 1)).toMatch(/between 1024 and 65535/i);
    expect(validatePort(PORT_MAX + 1)).toMatch(/between 1024 and 65535/i);
    expect(validatePort('8080.5')).toMatch(/whole integer/i);
    expect(validatePort('abc')).toMatch(/whole integer/i);
  });
});

describe('validateTimeoutMs', () => {
  it('validates lower bound and environment-specific upper boundaries', () => {
    expect(validateTimeoutMs(TIMEOUT_MIN_MS, { targetEnv: 'production', maxTimeoutMs: 10000 })).toBeNull();
    expect(validateTimeoutMs(10000, { targetEnv: 'production', maxTimeoutMs: 10000 })).toBeNull();
    expect(validateTimeoutMs(15000, { targetEnv: 'staging', maxTimeoutMs: 15000 })).toBeNull();
    expect(validateTimeoutMs(30000, { targetEnv: 'development', maxTimeoutMs: 30000 })).toBeNull();

    expect(
      validateTimeoutMs(TIMEOUT_MIN_MS - 1, { targetEnv: 'production', maxTimeoutMs: 10000 })
    ).toMatch(/at least 500 ms/i);
    expect(
      validateTimeoutMs(10001, { targetEnv: 'production', maxTimeoutMs: 10000 })
    ).toMatch(/cannot exceed 10000 ms/i);
    expect(
      validateTimeoutMs(15001, { targetEnv: 'staging', maxTimeoutMs: 15000 })
    ).toMatch(/cannot exceed 15000 ms/i);
    expect(validateTimeoutMs('500ms', { targetEnv: 'development', maxTimeoutMs: 30000 })).toMatch(
      /whole integer/i
    );
  });
});

describe('validateRateLimitRpm', () => {
  it('validates boundaries 10 to 10000', () => {
    expect(validateRateLimitRpm(RATE_LIMIT_MIN_RPM)).toBeNull();
    expect(validateRateLimitRpm(RATE_LIMIT_MAX_RPM)).toBeNull();
    expect(validateRateLimitRpm(RATE_LIMIT_MIN_RPM - 1)).toMatch(/between 10 and 10000/i);
    expect(validateRateLimitRpm(RATE_LIMIT_MAX_RPM + 1)).toMatch(/between 10 and 10000/i);
  });
});

describe('validateOwnerEmail, validateChecksumSha256, and validateReleaseNotes', () => {
  it('validates email format and max length', () => {
    expect(validateOwnerEmail('sre@deploygate.example.com')).toBeNull();
    expect(validateOwnerEmail('')).toMatch(/required/i);
    expect(validateOwnerEmail('bad@domain')).toMatch(/valid corporate or team email/i);
    expect(validateOwnerEmail(`${'a'.repeat(250)}@x.com`)).toMatch(/254 characters/i);
  });

  it('validates 64-character hex SHA-256 checksums', () => {
    expect(validateChecksumSha256(VALID_SHA256)).toBeNull();
    expect(validateChecksumSha256(VALID_SHA256.toUpperCase())).toBeNull();
    expect(validateChecksumSha256('')).toMatch(/required/i);
    expect(validateChecksumSha256(VALID_SHA256.slice(0, 63))).toMatch(/64 hexadecimal/i);
    expect(validateChecksumSha256(`g${VALID_SHA256.slice(1)}`)).toMatch(/64 hexadecimal/i);
  });

  it('validates release notes max length boundary', () => {
    expect(validateReleaseNotes('')).toBeNull();
    expect(validateReleaseNotes('a'.repeat(RELEASE_NOTES_MAX_LEN))).toBeNull();
    expect(validateReleaseNotes('a'.repeat(RELEASE_NOTES_MAX_LEN + 1))).toMatch(
      /cannot exceed 280/i
    );
  });
});
