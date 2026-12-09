import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Download, Server } from 'lucide-react';
import heroBlueprintImg from '@assets/images/pipeline_architecture_visual_1796798008412.jpg';
import EnvironmentMatrixSection from '@/components/EnvironmentMatrixSection';
import ManifestTable from '@/components/ManifestTable';
import ValidatorForm from '@/components/ValidatorForm';
import { CompileEnvironment, resolveEnvironmentPolicy } from '@services/envConfig';
import {
  clearStoredManifests,
  loadStoredManifests,
  ReleaseManifestRecord,
  saveStoredManifests,
} from '@services/manifestStorage';
import { ValidatedReleasePayload } from '@utils/validators';

const AssetPipelineSection = lazy(() => import('@/components/AssetPipelineSection'));

export default function App() {
  const policy = useMemo(() => resolveEnvironmentPolicy(), []);
  const [targetEnv, setTargetEnv] = useState<CompileEnvironment>(policy.env);
  const [manifests, setManifests] = useState<ReleaseManifestRecord[]>(() =>
    loadStoredManifests()
  );
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    document.title = policy.appTitle;
  }, [policy.appTitle]);

  useEffect(() => {
    saveStoredManifests(manifests);
  }, [manifests]);

  function handleManifestValidated(
    payload: ValidatedReleasePayload,
    validatedTarget: CompileEnvironment
  ) {
    const newRecord: ReleaseManifestRecord = {
      id: `${payload.serviceName}-${Date.now()}`,
      targetEnv: validatedTarget,
      ...payload,
      validatedAt: new Date().toISOString(),
    };
    setManifests((prev) => [newRecord, ...prev]);
  }

  function handleRemoveManifest(id: string) {
    setManifests((prev) => prev.filter((item) => item.id !== id));
  }

  function handleClearAll() {
    clearStoredManifests();
    setManifests([]);
  }

  function handleExportBundle() {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      environmentPolicy: policy,
      manifests,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `deploygate-${policy.env}-bundle.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  function scrollToValidator() {
    document.getElementById('validator')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DeployGate
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#validator"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Validator
            </a>
            <a
              href="#manifests"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Manifests
            </a>
            <a
              href="#environment"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Environment
            </a>
            <a
              href="#pipeline"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Pipeline
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportBundle}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Config
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="bg-white py-12 md:py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="capitalize">{policy.env} environment</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">v{policy.appVersion}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{policy.buildOutDir}</span>
                  </div>

                  <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                    Verify release payloads before they reach production.
                  </h1>

                  <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                    Validate service names, semantic versions, TLS endpoints, timeout ceilings,
                    and SHA-256 checksums against environment-aware policies compiled for
                    development, staging, and production.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={scrollToValidator}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    Validate Release Payload
                  </button>
                  <a
                    href="#environment"
                    className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    Inspect Build Policy
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  {!imageLoadFailed ? (
                    <img
                      src={heroBlueprintImg}
                      alt="Isometric illustration of multi-environment deployment nodes and validation conduits"
                      referrerPolicy="no-referrer"
                      onError={() => setImageLoadFailed(true)}
                      className="h-64 w-full object-cover lg:h-full"
                    />
                  ) : (
                    <div className="flex h-64 flex-col items-center justify-center gap-3 bg-slate-100 p-8 text-center lg:h-full">
                      <Server className="h-8 w-8 text-slate-400" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-700">
                        Multi-Environment Release Pipeline
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 md:grid-cols-4 md:divide-x md:divide-y-0">
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500">Compile Target</p>
                <p className="mt-1 font-mono text-sm font-semibold capitalize text-slate-900">
                  {policy.env}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500">Timeout Ceiling</p>
                <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {policy.maxTimeoutMs.toLocaleString()} ms
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500">Sourcemaps</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {policy.sourcemapsEnabled ? 'Enabled' : 'Disabled'}
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-slate-500">Queued Manifests</p>
                <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {manifests.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        <ValidatorForm
          activeCompileEnv={policy.env}
          targetEnv={targetEnv}
          onTargetEnvChange={setTargetEnv}
          onManifestValidated={handleManifestValidated}
        />

        <ManifestTable
          manifests={manifests}
          onRemoveManifest={handleRemoveManifest}
          onClearAll={handleClearAll}
          onQuickJumpToValidator={scrollToValidator}
        />

        <EnvironmentMatrixSection policy={policy} />

        <Suspense
          fallback={
            <section className="border-t border-slate-200 bg-white py-14">
              <div className="mx-auto max-w-[1200px] px-6">
                <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-slate-50" />
              </div>
            </section>
          }
        >
          <AssetPipelineSection policy={policy} />
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            DeployGate Release Studio · Multi-Environment Vite Build &amp; Validation Reference
          </p>
          <div className="flex items-center gap-4">
            <a
              href="/release-template.json"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 transition-colors"
            >
              Public Schema Template
            </a>
            <span aria-hidden="true">·</span>
            <span className="font-mono">API: {policy.apiBaseUrl}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
