import { CompileEnvironment } from '@services/envConfig';

export interface ReleasePayloadInput {
  serviceName: string;
  version: string;
  endpointUrl: string;
  port: string | number;
  timeoutMs: string | number;
  rateLimitRpm: string | number;
  ownerEmail: string;
  checksumSha256: string;
  releaseNotes: string;
}

export interface ValidatedReleasePayload {
  serviceName: string;
  version: string;
  endpointUrl: string;
  port: number;
  timeoutMs: number;
  rateLimitRpm: number;
  ownerEmail: string;
  checksumSha256: string;
  releaseNotes: string;
}

export type ReleaseFieldKey = keyof ReleasePayloadInput;

export interface ValidationPolicyOptions {
  targetEnv: CompileEnvironment;
  strictHttps: boolean;
  maxTimeoutMs: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<ReleaseFieldKey, string>>;
  sanitized?: ValidatedReleasePayload;
}

export const SERVICE_NAME_MIN_LEN = 3;
export const SERVICE_NAME_MAX_LEN = 48;
export const PORT_MIN = 1024;
export const PORT_MAX = 65535;
export const TIMEOUT_MIN_MS = 500;
export const RATE_LIMIT_MIN_RPM = 10;
export const RATE_LIMIT_MAX_RPM = 10000;
export const RELEASE_NOTES_MAX_LEN = 280;

const SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const SHA256_REGEX = /^[a-fA-F0-9]{64}$/;

function parseStrictInteger(value: string | number): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateServiceName(raw: string): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return 'Service name is required.';
  }
  if (value.length < SERVICE_NAME_MIN_LEN) {
    return `Service name must be at least ${SERVICE_NAME_MIN_LEN} characters.`;
  }
  if (value.length > SERVICE_NAME_MAX_LEN) {
    return `Service name must not exceed ${SERVICE_NAME_MAX_LEN} characters.`;
  }
  if (/[A-Z]/.test(value)) {
    return 'Service name must use lowercase letters only (no uppercase characters).';
  }
  if (!/^[a-z0-9-]+$/.test(value)) {
    return 'Service name may only contain lowercase letters, numbers, and hyphens.';
  }
  if (value.startsWith('-') || value.endsWith('-')) {
    return 'Service name cannot start or end with a hyphen.';
  }
  if (/^[0-9]/.test(value)) {
    return 'Service name must start with a lowercase letter.';
  }
  if (value.includes('--')) {
    return 'Service name cannot contain consecutive hyphens.';
  }
  return null;
}

export function validateSemver(raw: string): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return 'Semantic version is required.';
  }
  if (/^v/i.test(value)) {
    return 'Omit the leading "v" prefix (use 1.0.0 instead of v1.0.0).';
  }
  if (!SEMVER_REGEX.test(value)) {
    return 'Version must follow SemVer format (e.g. 2.4.0 or 2.4.0-rc.1) without leading zeros.';
  }
  return null;
}

export function validateEndpointUrl(
  raw: string,
  options: Pick<ValidationPolicyOptions, 'strictHttps' | 'targetEnv'>
): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return 'Target endpoint URL is required.';
  }
  if (/\s/.test(value)) {
    return 'Endpoint URL cannot contain whitespace.';
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return 'Endpoint URL must be a valid absolute URL including protocol (e.g. https://api.example.com).';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'Endpoint URL must use http:// or https:// protocol.';
  }

  if (!parsed.hostname) {
    return 'Endpoint URL must include a valid hostname.';
  }

  if (options.strictHttps && parsed.protocol !== 'https:') {
    return `HTTPS is required for ${options.targetEnv} target endpoints.`;
  }

  return null;
}

export function validatePort(raw: string | number): string | null {
  const parsed = parseStrictInteger(raw);
  if (parsed === null) {
    return 'Port must be a whole integer.';
  }
  if (parsed < PORT_MIN || parsed > PORT_MAX) {
    return `Port must be an unprivileged port between ${PORT_MIN} and ${PORT_MAX}.`;
  }
  return null;
}

export function validateTimeoutMs(
  raw: string | number,
  options: Pick<ValidationPolicyOptions, 'maxTimeoutMs' | 'targetEnv'>
): string | null {
  const parsed = parseStrictInteger(raw);
  if (parsed === null) {
    return 'Timeout must be a whole integer in milliseconds.';
  }
  if (parsed < TIMEOUT_MIN_MS) {
    return `Timeout must be at least ${TIMEOUT_MIN_MS} ms to prevent premature request aborts.`;
  }
  if (parsed > options.maxTimeoutMs) {
    return `Timeout cannot exceed ${options.maxTimeoutMs} ms for ${options.targetEnv} targets.`;
  }
  return null;
}

export function validateRateLimitRpm(raw: string | number): string | null {
  const parsed = parseStrictInteger(raw);
  if (parsed === null) {
    return 'Rate limit must be a whole integer (requests per minute).';
  }
  if (parsed < RATE_LIMIT_MIN_RPM || parsed > RATE_LIMIT_MAX_RPM) {
    return `Rate limit must be between ${RATE_LIMIT_MIN_RPM} and ${RATE_LIMIT_MAX_RPM} req/min.`;
  }
  return null;
}

export function validateOwnerEmail(raw: string): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return 'Release owner email is required.';
  }
  if (value.length > 254) {
    return 'Email address must not exceed 254 characters.';
  }
  if (!EMAIL_REGEX.test(value)) {
    return 'Enter a valid corporate or team email address (e.g. sre@company.com).';
  }
  return null;
}

export function validateChecksumSha256(raw: string): string | null {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    return 'Artifact SHA-256 checksum is required.';
  }
  if (!SHA256_REGEX.test(value)) {
    return 'SHA-256 checksum must be exactly 64 hexadecimal characters (0-9, a-f).';
  }
  return null;
}

export function validateReleaseNotes(raw: string): string | null {
  const value = typeof raw === 'string' ? raw : '';
  if (value.length > RELEASE_NOTES_MAX_LEN) {
    return `Release notes cannot exceed ${RELEASE_NOTES_MAX_LEN} characters (${value.length}/${RELEASE_NOTES_MAX_LEN}).`;
  }
  return null;
}

export function validateReleasePayload(
  input: ReleasePayloadInput,
  policy: ValidationPolicyOptions
): ValidationResult {
  const errors: Partial<Record<ReleaseFieldKey, string>> = {};

  const serviceNameErr = validateServiceName(input.serviceName);
  if (serviceNameErr) errors.serviceName = serviceNameErr;

  const versionErr = validateSemver(input.version);
  if (versionErr) errors.version = versionErr;

  const endpointErr = validateEndpointUrl(input.endpointUrl, policy);
  if (endpointErr) errors.endpointUrl = endpointErr;

  const portErr = validatePort(input.port);
  if (portErr) errors.port = portErr;

  const timeoutErr = validateTimeoutMs(input.timeoutMs, policy);
  if (timeoutErr) errors.timeoutMs = timeoutErr;

  const rateLimitErr = validateRateLimitRpm(input.rateLimitRpm);
  if (rateLimitErr) errors.rateLimitRpm = rateLimitErr;

  const ownerEmailErr = validateOwnerEmail(input.ownerEmail);
  if (ownerEmailErr) errors.ownerEmail = ownerEmailErr;

  const checksumErr = validateChecksumSha256(input.checksumSha256);
  if (checksumErr) errors.checksumSha256 = checksumErr;

  const notesErr = validateReleaseNotes(input.releaseNotes);
  if (notesErr) errors.releaseNotes = notesErr;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      serviceName: input.serviceName.trim(),
      version: input.version.trim(),
      endpointUrl: input.endpointUrl.trim(),
      port: parseStrictInteger(input.port) as number,
      timeoutMs: parseStrictInteger(input.timeoutMs) as number,
      rateLimitRpm: parseStrictInteger(input.rateLimitRpm) as number,
      ownerEmail: input.ownerEmail.trim(),
      checksumSha256: input.checksumSha256.trim().toLowerCase(),
      releaseNotes: input.releaseNotes.trim(),
    },
  };
}
