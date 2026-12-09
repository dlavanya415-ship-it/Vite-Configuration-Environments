import { EnvironmentPolicy, getEnvironmentComparisonMatrix } from '@services/envConfig';

interface EnvironmentMatrixSectionProps {
  policy: EnvironmentPolicy;
}

export default function EnvironmentMatrixSection({ policy }: EnvironmentMatrixSectionProps) {
  const matrixRows = getEnvironmentComparisonMatrix();

  const runtimeEntries = [
    { key: '__APP_ENV__', value: policy.env },
    { key: '__APP_VERSION__', value: policy.appVersion },
    { key: '__API_BASE_URL__', value: policy.apiBaseUrl },
    { key: '__BUILD_OUT_DIR__', value: policy.buildOutDir },
    { key: '__SOURCEMAPS_ENABLED__', value: String(policy.sourcemapsEnabled) },
    { key: 'VITE_STRICT_HTTPS', value: String(policy.strictHttps) },
    { key: 'VITE_MAX_TIMEOUT_MS', value: `${policy.maxTimeoutMs} ms` },
    { key: 'VITE_FEATURE_VERBOSE_DIAGNOSTICS', value: String(policy.verboseDiagnostics) },
  ];

  return (
    <section
      id="environment"
      className="border-t border-slate-200 bg-slate-50 py-14"
      aria-labelledby="environment-heading"
    >
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col gap-2 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Multi-Mode Compile Configuration
            </p>
            <h2
              id="environment-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-slate-900"
            >
              Environment Matrix &amp; Injected Globals
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-500">
            Compiled via loadEnv(&ldquo;{policy.viteMode}&rdquo;)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Active Compile &amp; Runtime Values
              </h3>
            </div>
            <dl className="divide-y divide-slate-200 text-xs">
              {runtimeEntries.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between gap-4 px-4 py-2.5"
                >
                  <dt className="font-mono text-slate-600">{entry.key}</dt>
                  <dd className="truncate font-mono font-medium text-slate-900">
                    {entry.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Compile Mode Comparison (.env.development / .env.staging / .env.production)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="px-4 py-2.5">Mode</th>
                    <th className="px-4 py-2.5">Output Directory</th>
                    <th className="px-4 py-2.5">Sourcemaps</th>
                    <th className="px-4 py-2.5">HTTPS Policy</th>
                    <th className="px-4 py-2.5 text-right">Max Timeout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {matrixRows.map((row) => {
                    const isCurrent = row.env === policy.env;
                    return (
                      <tr
                        key={row.env}
                        className={isCurrent ? 'bg-blue-50/50' : 'hover:bg-slate-50'}
                      >
                        <td className="px-4 py-3 text-xs font-semibold capitalize text-slate-900">
                          {row.env}
                          {isCurrent && (
                            <span className="ml-2 font-mono text-[11px] font-normal text-blue-700">
                              (active)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {row.outDir}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {row.sourcemaps ? 'Enabled' : 'Disabled'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {row.strictHttps ? 'HTTPS required' : 'HTTP/HTTPS'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-900">
                          {row.maxTimeoutMs.toLocaleString()} ms
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
