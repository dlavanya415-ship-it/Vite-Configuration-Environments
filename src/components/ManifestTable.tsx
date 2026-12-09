import { useMemo, useState } from 'react';
import { Check, Copy, Search, Trash2 } from 'lucide-react';
import { CompileEnvironment } from '@services/envConfig';
import { ReleaseManifestRecord } from '@services/manifestStorage';

interface ManifestTableProps {
  manifests: ReleaseManifestRecord[];
  onRemoveManifest: (id: string) => void;
  onClearAll: () => void;
  onQuickJumpToValidator: () => void;
}

type EnvFilter = 'all' | CompileEnvironment;

export default function ManifestTable({
  manifests,
  onRemoveManifest,
  onClearAll,
  onQuickJumpToValidator,
}: ManifestTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [envFilter, setEnvFilter] = useState<EnvFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredManifests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return manifests.filter((item) => {
      if (envFilter !== 'all' && item.targetEnv !== envFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.serviceName.toLowerCase().includes(query) ||
        item.version.toLowerCase().includes(query) ||
        item.ownerEmail.toLowerCase().includes(query) ||
        item.endpointUrl.toLowerCase().includes(query)
      );
    });
  }, [manifests, searchQuery, envFilter]);

  const selectedRecord = useMemo(
    () => manifests.find((item) => item.id === selectedId) ?? filteredManifests[0] ?? null,
    [manifests, selectedId, filteredManifests]
  );

  async function handleCopyJson(record: ReleaseManifestRecord) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(record, null, 2));
      setCopiedId(record.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === record.id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  return (
    <section
      id="manifests"
      className="border-t border-slate-200 bg-white py-14"
      aria-labelledby="manifests-heading"
    >
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col gap-4 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Validated Queue
            </p>
            <h2
              id="manifests-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-slate-900"
            >
              Queued Release Manifests
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter service, version, owner..."
                aria-label="Filter queued release manifests"
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
              role="group"
              aria-label="Filter manifests by environment"
            >
              {(['all', 'development', 'staging', 'production'] as EnvFilter[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEnvFilter(mode)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    envFilter === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {manifests.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
              >
                Clear Queue
              </button>
            )}
          </div>
        </div>

        {manifests.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-12 text-center">
            <h3 className="text-base font-semibold text-slate-900">
              No validated release manifests queued
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Submit a validated service payload above or load a preset from{' '}
              <code className="font-mono text-xs text-slate-800">/release-template.json</code> to
              inspect its release manifest.
            </p>
            <button
              type="button"
              onClick={onQuickJumpToValidator}
              className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Open Payload Validator
            </button>
          </div>
        ) : filteredManifests.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No manifests match &ldquo;{searchQuery || envFilter}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setEnvFilter('all');
              }}
              className="mt-3 text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              Reset search filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-lg border border-slate-200 lg:col-span-8">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="px-4 py-2.5">Service</th>
                      <th className="px-4 py-2.5">Target</th>
                      <th className="px-4 py-2.5">Version</th>
                      <th className="px-4 py-2.5 text-right">Port</th>
                      <th className="px-4 py-2.5 text-right">Timeout</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredManifests.map((record) => {
                      const isSelected = selectedRecord?.id === record.id;
                      return (
                        <tr
                          key={record.id}
                          onClick={() => setSelectedId(record.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-2.5">
                            <div className="font-mono text-xs font-medium text-slate-900">
                              {record.serviceName}
                            </div>
                            <div className="truncate max-w-[210px] text-xs text-slate-500">
                              {record.ownerEmail}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs font-medium capitalize text-slate-700">
                            {record.targetEnv}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-xs text-slate-800">
                            {record.version}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                            {record.port}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                            {record.timeoutMs.toLocaleString()} ms
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div
                              className="inline-flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleCopyJson(record)}
                                aria-label={`Copy JSON for ${record.serviceName}`}
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                {copiedId === record.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveManifest(record.id)}
                                aria-label={`Remove ${record.serviceName}`}
                                className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedRecord && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 lg:col-span-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <p className="text-xs text-slate-500">Selected Manifest</p>
                    <h3 className="font-mono text-sm font-semibold text-slate-900">
                      {selectedRecord.serviceName}@{selectedRecord.version}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyJson(selectedRecord)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    {copiedId === selectedRecord.id ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>

                <pre className="mt-3 max-h-[290px] overflow-auto rounded border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-800">
                  {JSON.stringify(selectedRecord, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
