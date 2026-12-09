import '@assets/styles/pipeline.css';
import shieldCheckIcon from '@assets/icons/shield-check.svg';
import architectureVisual from '@assets/images/pipeline_architecture_visual_1796798008412.jpg';
import { EnvironmentPolicy } from '@services/envConfig';

interface AssetPipelineSectionProps {
  policy: EnvironmentPolicy;
}

const ALIAS_ROWS = [
  { alias: '@', target: 'src/', purpose: 'Application root components and entry modules' },
  { alias: '@utils', target: 'src/utils/', purpose: 'Pure validation functions and SHA-256 utilities' },
  { alias: '@services', target: 'src/services/', purpose: 'Runtime environment resolution and manifest storage' },
  { alias: '@assets', target: 'src/assets/', purpose: 'Bundled icons, split CSS, and raster illustrations' },
];

const CHUNK_GROUPS = [
  { chunk: 'vendor-react', pattern: 'node_modules/react, react-dom', strategy: 'Long-term immutable vendor cache' },
  { chunk: 'vendor-ui', pattern: 'node_modules/lucide-react, motion', strategy: 'UI primitives and motion runtime' },
  { chunk: 'app-validators', pattern: 'src/utils/*', strategy: 'Isolated validation & checksum engine' },
  { chunk: 'app-services', pattern: 'src/services/*', strategy: 'Environment & storage adapters' },
  { chunk: 'AssetPipelineSection', pattern: 'Dynamic React.lazy() + pipeline.css', strategy: 'Split JS + dedicated CSS chunk' },
];

export default function AssetPipelineSection({ policy }: AssetPipelineSectionProps) {
  const isSvgInlined = shieldCheckIcon.startsWith('data:');

  return (
    <section
      id="pipeline"
      className="border-t border-slate-200 bg-white py-14"
      aria-labelledby="pipeline-heading"
    >
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="flex flex-col gap-2 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Build Optimization &amp; Asset Resolution
            </p>
            <h2
              id="pipeline-heading"
              className="mt-1 text-2xl font-semibold tracking-tight text-slate-900"
            >
              Path Aliases, Asset Inlining &amp; Chunk Splitting
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Active output directory:{' '}
            <code className="font-mono text-xs text-slate-900">{policy.buildOutDir}</code>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Configured Path Aliases
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="px-4 py-2.5">Alias</th>
                      <th className="px-4 py-2.5">Resolved Path</th>
                      <th className="px-4 py-2.5">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {ALIAS_ROWS.map((row) => (
                      <tr key={row.alias} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-xs font-medium text-blue-700">
                          {row.alias}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                          {row.target}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{row.purpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-lg border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Rollup Manual Chunks &amp; CSS Splitting
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="px-4 py-2.5">Chunk Name</th>
                      <th className="px-4 py-2.5">Module Scope</th>
                      <th className="px-4 py-2.5">Cache Strategy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {CHUNK_GROUPS.map((group) => (
                      <tr key={group.chunk} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-900">
                          {group.chunk}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {group.pattern}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{group.strategy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="pipeline-blueprint-frame rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
                <img
                  src={shieldCheckIcon}
                  alt="Shield verification emblem"
                  width={20}
                  height={20}
                  className="mt-0.5 h-5 w-5 shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Static Asset Handling Verification
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Assets under 4,096 bytes inline directly as data URIs; larger assets emit to
                    hashed subdirectories.
                  </p>
                </div>
              </div>

              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2.5">
                  <dt className="text-slate-500">assetsInlineLimit</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">4,096 bytes</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2.5">
                  <dt className="text-slate-500">CSS Code Splitting</dt>
                  <dd className="font-mono font-medium text-slate-900">Enabled (cssCodeSplit)</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2.5">
                  <dt className="text-slate-500">Small SVG Resolution</dt>
                  <dd className="font-mono text-slate-900">
                    {isSvgInlined ? 'Inlined (data URI)' : 'Served by Vite Dev'}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 border-b border-slate-200/80 pb-2.5">
                  <dt className="text-slate-500">Raster Asset Path (@assets/images/...)</dt>
                  <dd className="pipeline-code-block truncate font-mono text-[11px] text-slate-800">
                    {architectureVisual}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Public Template Asset</dt>
                  <dd>
                    <a
                      href="/release-template.json"
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-blue-700 underline underline-offset-2 hover:text-blue-900"
                    >
                      /release-template.json
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
