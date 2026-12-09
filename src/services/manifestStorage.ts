import { CompileEnvironment } from '@services/envConfig';

export interface ReleaseManifestRecord {
  id: string;
  targetEnv: CompileEnvironment;
  serviceName: string;
  version: string;
  endpointUrl: string;
  port: number;
  timeoutMs: number;
  rateLimitRpm: number;
  ownerEmail: string;
  checksumSha256: string;
  releaseNotes: string;
  validatedAt: string;
}

const STORAGE_KEY = 'deploygate.release_manifests.v3';

export function loadStoredManifests(): ReleaseManifestRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is ReleaseManifestRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.serviceName === 'string' &&
        typeof item.version === 'string'
    );
  } catch {
    return [];
  }
}

export function saveStoredManifests(records: ReleaseManifestRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors in restricted browser storage contexts
  }
}

export function clearStoredManifests(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
