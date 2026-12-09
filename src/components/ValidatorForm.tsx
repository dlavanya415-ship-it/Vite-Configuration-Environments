import { useState } from 'react';
import { AlertCircle, CheckCircle2, FileDown, KeyRound, RotateCcw } from 'lucide-react';
import { CompileEnvironment } from '@services/envConfig';
import { computeSha256Hex } from '@utils/checksum';
import {
  RELEASE_NOTES_MAX_LEN,
  ReleaseFieldKey,
  ReleasePayloadInput,
  ValidatedReleasePayload,
  validateReleasePayload,
} from '@utils/validators';

interface ValidatorFormProps {
  activeCompileEnv: CompileEnvironment;
  targetEnv: CompileEnvironment;
  onTargetEnvChange: (env: CompileEnvironment) => void;
  onManifestValidated: (payload: ValidatedReleasePayload, targetEnv: CompileEnvironment) => void;
}

const TARGET_ENV_POLICY: Record<
  CompileEnvironment,
  { strictHttps: boolean; maxTimeoutMs: number; defaultRateLimit: number }
> = {
  development: { strictHttps: false, maxTimeoutMs: 30000, defaultRateLimit: 120 },
  staging: { strictHttps: true, maxTimeoutMs: 15000, defaultRateLimit: 600 },
  production: { strictHttps: true, maxTimeoutMs: 10000, defaultRateLimit: 1200 },
};

const INITIAL_INPUT: ReleasePayloadInput = {
  serviceName: '',
  version: '',
  endpointUrl: '',
  port: '8443',
  timeoutMs: '5000',
  rateLimitRpm: '600',
  ownerEmail: '',
  checksumSha256: '',
  releaseNotes: '',
};

export default function ValidatorForm({
  activeCompileEnv,
  targetEnv,
  onTargetEnvChange,
  onManifestValidated,
}: ValidatorFormProps) {
  const [formValues, setFormValues] = useState<ReleasePayloadInput>(INITIAL_INPUT);
  const [errors, setErrors] = useState<Partial<Record<ReleaseFieldKey, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<ReleaseFieldKey, boolean>>>({});
  const [submitBanner, setSubmitBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isLoadingTemplate, setIsLoadingTemplate] = useState(false);

  const policy = TARGET_ENV_POLICY[targetEnv];

  function runFieldValidation(nextValues: ReleasePayloadInput, field?: ReleaseFieldKey) {
    const result = validateReleasePayload(nextValues, {
      targetEnv,
      strictHttps: policy.strictHttps,
      maxTimeoutMs: policy.maxTimeoutMs,
    });

    if (field) {
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.errors[field]) {
          updated[field] = result.errors[field];
        } else {
          delete updated[field];
        }
        return updated;
      });
    } else {
      setErrors(result.errors);
    }

    return result;
  }

  function handleChange(field: ReleaseFieldKey, value: string) {
    const nextValues = { ...formValues, [field]: value };
    setFormValues(nextValues);
    setSubmitBanner(null);
    if (touched[field]) {
      runFieldValidation(nextValues, field);
    }
  }

  function handleBlur(field: ReleaseFieldKey) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    runFieldValidation(formValues, field);
  }

  function handleEnvironmentSwitch(nextEnv: CompileEnvironment) {
    onTargetEnvChange(nextEnv);
    setSubmitBanner(null);
    const nextPolicy = TARGET_ENV_POLICY[nextEnv];
    const result = validateReleasePayload(formValues, {
      targetEnv: nextEnv,
      strictHttps: nextPolicy.strictHttps,
      maxTimeoutMs: nextPolicy.maxTimeoutMs,
    });
    if (Object.keys(touched).length > 0) {
      setErrors(result.errors);
    }
  }

  async function handleLoadPublicTemplate() {
    setIsLoadingTemplate(true);
    setSubmitBanner(null);
    try {
      const response = await fetch('/release-template.json');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      const preset = data?.presets?.[targetEnv];
      if (!preset) {
        throw new Error('Missing environment preset');
      }
      const nextValues: ReleasePayloadInput = {
        serviceName: String(preset.serviceName ?? ''),
        version: String(preset.version ?? ''),
        endpointUrl: String(preset.endpointUrl ?? ''),
        port: String(preset.port ?? '8443'),
        timeoutMs: String(preset.timeoutMs ?? '5000'),
        rateLimitRpm: String(preset.rateLimitRpm ?? policy.defaultRateLimit),
        ownerEmail: String(preset.ownerEmail ?? ''),
        checksumSha256: String(preset.checksumSha256 ?? ''),
        releaseNotes: String(preset.releaseNotes ?? ''),
      };
      setFormValues(nextValues);
      setTouched({
        serviceName: true,
        version: true,
        endpointUrl: true,
        port: true,
        timeoutMs: true,
        rateLimitRpm: true,
        ownerEmail: true,
        checksumSha256: true,
        releaseNotes: true,
      });
      runFieldValidation(nextValues);
    } catch {
      setSubmitBanner({
        type: 'error',
        message: 'Unable to load /release-template.json from public static assets.',
      });
    } finally {
      setIsLoadingTemplate(false);
    }
  }

  async function handleGenerateChecksum() {
    const seed = `${formValues.serviceName || 'service'}:${formValues.version || '1.0.0'}:${targetEnv}:${Date.now()}`;
    const digest = await computeSha256Hex(seed);
    const nextValues = { ...formValues, checksumSha256: digest };
    setFormValues(nextValues);
    setTouched((prev) => ({ ...prev, checksumSha256: true }));
    runFieldValidation(nextValues, 'checksumSha256');
  }

  function handleReset() {
    setFormValues(INITIAL_INPUT);
    setErrors({});
    setTouched({});
    setSubmitBanner(null);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const allTouched: Partial<Record<ReleaseFieldKey, boolean>> = {
      serviceName: true,
      version: true,
      endpointUrl: true,
      port: true,
      timeoutMs: true,
      rateLimitRpm: true,
      ownerEmail: true,
      checksumSha256: true,
      releaseNotes: true,
    };
    setTouched(allTouched);

    const result = runFieldValidation(formValues);
    if (!result.valid || !result.sanitized) {
      const errorCount = Object.keys(result.errors).length;
      setSubmitBanner({
        type: 'error',
        message: `Validation blocked submission: resolve ${errorCount} field ${
          errorCount === 1 ? 'error' : 'errors'
        } highlighted below.`,
      });
      return;
    }

    onManifestValidated(result.sanitized, targetEnv);
    setSubmitBanner({
      type: 'success',
      message: `Manifest ${result.sanitized.serviceName}@${result.sanitized.version} passed ${targetEnv} policy checks and was queued.`,
    });
  }

  const notesLength = formValues.releaseNotes.length;

  return (
    <section
      id="validator"
      className="border-t border-slate-200 bg-slate-50 py-14"
      aria-labelledby="validator-heading"
    >
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col gap-4 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Client-Side Release Gate
            </p>
            <h2
              id="validator-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-slate-900"
            >
              Payload Schema &amp; Policy Validator
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
              role="group"
              aria-label="Validation target environment"
            >
              {(['development', 'staging', 'production'] as CompileEnvironment[]).map((envMode) => {
                const isActive = targetEnv === envMode;
                return (
                  <button
                    key={envMode}
                    type="button"
                    onClick={() => handleEnvironmentSwitch(envMode)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {envMode}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLoadPublicTemplate}
              disabled={isLoadingTemplate}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              {isLoadingTemplate ? 'Loading Template...' : 'Load Sample Template'}
            </button>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            Active policy: <strong className="font-semibold text-slate-900">{targetEnv}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Protocol:{' '}
            <span className="font-mono text-slate-900">
              {policy.strictHttps ? 'HTTPS only' : 'HTTP or HTTPS'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Max timeout:{' '}
            <span className="font-mono tabular-nums text-slate-900">
              {policy.maxTimeoutMs.toLocaleString()} ms
            </span>
          </span>
          {targetEnv !== activeCompileEnv && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700">
                Simulating {targetEnv} rules inside {activeCompileEnv} build
              </span>
            </>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-lg border border-slate-200 bg-white p-6 md:p-8"
        >
          {submitBanner && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-6 flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${
                submitBanner.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {submitBanner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              )}
              <span>{submitBanner.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="serviceName" className="block text-xs font-medium text-slate-700">
                Service Name
              </label>
              <input
                id="serviceName"
                name="serviceName"
                type="text"
                placeholder="billing-webhook-api"
                value={formValues.serviceName}
                onChange={(e) => handleChange('serviceName', e.target.value)}
                onBlur={() => handleBlur('serviceName')}
                aria-invalid={Boolean(errors.serviceName)}
                aria-describedby={errors.serviceName ? 'serviceName-error' : 'serviceName-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.serviceName
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.serviceName ? (
                <p id="serviceName-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.serviceName}</span>
                </p>
              ) : (
                <p id="serviceName-hint" className="mt-1.5 text-xs text-slate-500">
                  3–48 chars, lowercase alphanumeric and single hyphens.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="version" className="block text-xs font-medium text-slate-700">
                Semantic Version
              </label>
              <input
                id="version"
                name="version"
                type="text"
                placeholder="2.4.0-rc.1"
                value={formValues.version}
                onChange={(e) => handleChange('version', e.target.value)}
                onBlur={() => handleBlur('version')}
                aria-invalid={Boolean(errors.version)}
                aria-describedby={errors.version ? 'version-error' : 'version-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono tabular-nums text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.version
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.version ? (
                <p id="version-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.version}</span>
                </p>
              ) : (
                <p id="version-hint" className="mt-1.5 text-xs text-slate-500">
                  Strict SemVer without &ldquo;v&rdquo; prefix (e.g. 3.1.2).
                </p>
              )}
            </div>

            <div>
              <label htmlFor="ownerEmail" className="block text-xs font-medium text-slate-700">
                Release Owner Email
              </label>
              <input
                id="ownerEmail"
                name="ownerEmail"
                type="email"
                placeholder="sre-oncall@deploygate.example.com"
                value={formValues.ownerEmail}
                onChange={(e) => handleChange('ownerEmail', e.target.value)}
                onBlur={() => handleBlur('ownerEmail')}
                aria-invalid={Boolean(errors.ownerEmail)}
                aria-describedby={errors.ownerEmail ? 'ownerEmail-error' : 'ownerEmail-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.ownerEmail
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.ownerEmail ? (
                <p id="ownerEmail-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.ownerEmail}</span>
                </p>
              ) : (
                <p id="ownerEmail-hint" className="mt-1.5 text-xs text-slate-500">
                  Notified on deployment gate approval or rollback.
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="endpointUrl" className="block text-xs font-medium text-slate-700">
                Target Endpoint URL
              </label>
              <input
                id="endpointUrl"
                name="endpointUrl"
                type="url"
                placeholder={
                  policy.strictHttps
                    ? 'https://api.deploygate.example.com/v3'
                    : 'http://localhost:8080/health'
                }
                value={formValues.endpointUrl}
                onChange={(e) => handleChange('endpointUrl', e.target.value)}
                onBlur={() => handleBlur('endpointUrl')}
                aria-invalid={Boolean(errors.endpointUrl)}
                aria-describedby={errors.endpointUrl ? 'endpointUrl-error' : 'endpointUrl-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.endpointUrl
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.endpointUrl ? (
                <p id="endpointUrl-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.endpointUrl}</span>
                </p>
              ) : (
                <p id="endpointUrl-hint" className="mt-1.5 text-xs text-slate-500">
                  {policy.strictHttps
                    ? `Must use https:// in ${targetEnv} mode.`
                    : 'Allows http:// or https:// in development mode.'}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="port" className="block text-xs font-medium text-slate-700">
                Service Port
              </label>
              <input
                id="port"
                name="port"
                type="text"
                inputMode="numeric"
                placeholder="8443"
                value={formValues.port}
                onChange={(e) => handleChange('port', e.target.value)}
                onBlur={() => handleBlur('port')}
                aria-invalid={Boolean(errors.port)}
                aria-describedby={errors.port ? 'port-error' : 'port-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono tabular-nums text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.port
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.port ? (
                <p id="port-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.port}</span>
                </p>
              ) : (
                <p id="port-hint" className="mt-1.5 text-xs text-slate-500">
                  Unprivileged integer port (1024–65535).
                </p>
              )}
            </div>

            <div>
              <label htmlFor="timeoutMs" className="block text-xs font-medium text-slate-700">
                Request Timeout (ms)
              </label>
              <input
                id="timeoutMs"
                name="timeoutMs"
                type="text"
                inputMode="numeric"
                placeholder="5000"
                value={formValues.timeoutMs}
                onChange={(e) => handleChange('timeoutMs', e.target.value)}
                onBlur={() => handleBlur('timeoutMs')}
                aria-invalid={Boolean(errors.timeoutMs)}
                aria-describedby={errors.timeoutMs ? 'timeoutMs-error' : 'timeoutMs-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono tabular-nums text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.timeoutMs
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.timeoutMs ? (
                <p id="timeoutMs-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.timeoutMs}</span>
                </p>
              ) : (
                <p id="timeoutMs-hint" className="mt-1.5 text-xs text-slate-500">
                  500 ms to {policy.maxTimeoutMs.toLocaleString()} ms ceiling.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rateLimitRpm" className="block text-xs font-medium text-slate-700">
                Rate Limit (req/min)
              </label>
              <input
                id="rateLimitRpm"
                name="rateLimitRpm"
                type="text"
                inputMode="numeric"
                placeholder="600"
                value={formValues.rateLimitRpm}
                onChange={(e) => handleChange('rateLimitRpm', e.target.value)}
                onBlur={() => handleBlur('rateLimitRpm')}
                aria-invalid={Boolean(errors.rateLimitRpm)}
                aria-describedby={errors.rateLimitRpm ? 'rateLimitRpm-error' : 'rateLimitRpm-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono tabular-nums text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.rateLimitRpm
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.rateLimitRpm ? (
                <p id="rateLimitRpm-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.rateLimitRpm}</span>
                </p>
              ) : (
                <p id="rateLimitRpm-hint" className="mt-1.5 text-xs text-slate-500">
                  Integer throughput cap (10–10,000 req/min).
                </p>
              )}
            </div>

            <div className="md:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="checksumSha256" className="block text-xs font-medium text-slate-700">
                  Artifact SHA-256 Checksum
                </label>
                <button
                  type="button"
                  onClick={handleGenerateChecksum}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
                >
                  <KeyRound className="h-3 w-3" aria-hidden="true" />
                  Generate Digest
                </button>
              </div>
              <input
                id="checksumSha256"
                name="checksumSha256"
                type="text"
                placeholder="64-character hex digest"
                value={formValues.checksumSha256}
                onChange={(e) => handleChange('checksumSha256', e.target.value)}
                onBlur={() => handleBlur('checksumSha256')}
                aria-invalid={Boolean(errors.checksumSha256)}
                aria-describedby={errors.checksumSha256 ? 'checksumSha256-error' : 'checksumSha256-hint'}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.checksumSha256
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.checksumSha256 ? (
                <p id="checksumSha256-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.checksumSha256}</span>
                </p>
              ) : (
                <p id="checksumSha256-hint" className="mt-1.5 text-xs text-slate-500">
                  Exactly 64 hex characters (0–9, a–f).
                </p>
              )}
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="releaseNotes" className="block text-xs font-medium text-slate-700">
                  Release Notes (Optional)
                </label>
                <span className="font-mono tabular-nums text-xs text-slate-500">
                  {notesLength}/{RELEASE_NOTES_MAX_LEN}
                </span>
              </div>
              <textarea
                id="releaseNotes"
                name="releaseNotes"
                rows={2}
                placeholder="Summarize configuration changes, migration flags, or rollback instructions."
                value={formValues.releaseNotes}
                onChange={(e) => handleChange('releaseNotes', e.target.value)}
                onBlur={() => handleBlur('releaseNotes')}
                aria-invalid={Boolean(errors.releaseNotes)}
                aria-describedby={errors.releaseNotes ? 'releaseNotes-error' : undefined}
                className={`mt-1.5 block w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.releaseNotes
                    ? 'border-red-500 bg-red-50/40 focus:ring-red-200'
                    : 'border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {errors.releaseNotes && (
                <p id="releaseNotes-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.releaseNotes}</span>
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Fields
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Validate &amp; Queue Manifest
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
