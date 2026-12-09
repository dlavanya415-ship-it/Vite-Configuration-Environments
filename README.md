# DeployGate Release Studio

A Level 3 multi-environment web application built with **Vite**, **HTML5**, **CSS3 (Tailwind CSS v4)**, **React**, and **TypeScript/JavaScript**, configured for `development`, `staging`, and `production` compile targets with automated **Vitest** unit tests.

---

## 1. Environment Setup & Multi-Mode Configuration

Compile-time behavior is driven by `vite.config.js` using Vite's `loadEnv(mode, process.cwd(), '')` helper paired with three dedicated environment files:

| File | Mode | Output Directory | Sourcemaps | HTTPS Policy | Max Timeout |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `.env.development` | `development` | `dist/development` | Enabled (`true`) | HTTP or HTTPS (`false`) | `30000 ms` |
| `.env.staging` | `staging` | `dist/staging` | Enabled (`true`) | HTTPS required (`true`) | `15000 ms` |
| `.env.production` | `production` | `dist/production` | Disabled (`false`) | HTTPS required (`true`) | `10000 ms` |

### Compile-Time `define` Globals

`vite.config.js` injects the following compile-time globals (typed in `src/vite-env.d.ts` and read by `src/services/envConfig.ts`):

- `__APP_ENV__` — Active environment identifier (`development` | `staging` | `production`)
- `__APP_VERSION__` — Release version string from `VITE_APP_VERSION`
- `__API_BASE_URL__` — Mode-specific API base URL from `VITE_API_BASE_URL`
- `__BUILD_TIMESTAMP__` — ISO-8601 build timestamp
- `__SOURCEMAPS_ENABLED__` — `true` in non-production modes, `false` in production
- `__BUILD_OUT_DIR__` — Target output directory (`dist/development`, `dist/staging`, or `dist/production`)

---

## 2. Path Aliases & Static Asset Handling

### Configured Path Aliases (`vite.config.js` & `tsconfig.json`)

- `@` → `src/`
- `@utils` → `src/utils/`
- `@services` → `src/services/`
- `@assets` → `src/assets/`

### Static Assets & Inlining

- **`assetsInlineLimit: 4096`**: Small assets under 4 KB (such as `@assets/icons/shield-check.svg`) are inlined directly as `data:image/svg+xml` URIs in production builds to eliminate extra HTTP round trips.
- **Hashed Asset Output Paths**:
  - Entry & split JS bundles → `assets/js/[name]-[hash].js`
  - Split CSS bundles → `assets/css/[name]-[hash].css`
  - Images & SVGs above 4 KB (e.g., `@assets/images/pipeline_architecture_visual_*.jpg`) → `assets/images/[name]-[hash][extname]`
  - Fonts → `assets/fonts/[name]-[hash][extname]`
- **`public/` Directory**: Unhashed static files in `public/` (`public/favicon.svg`, `public/release-template.json`) are copied directly to the root of each mode's `dist/<mode>/` directory.

---

## 3. Production Build Optimization

- **Manual Chunk Splitting (`rollupOptions.output.manualChunks`)**:
  - `vendor-react` — `react` and `react-dom`
  - `vendor-ui` — `lucide-react` and `motion`
  - `vendor-core` — Remaining third-party packages in `node_modules`
  - `app-validators` — Client-side validation & checksum modules (`src/utils/*`)
  - `app-services` — Environment & persistence modules (`src/services/*`)
- **CSS Code Splitting (`cssCodeSplit: true`)**:
  - Lazy-loaded sections (`src/components/AssetPipelineSection.tsx` importing `@assets/styles/pipeline.css`) emit separate hashed JS and CSS chunks that load on demand.

---

## 4. Client-Side Input Validation Rules

Implemented in `src/utils/validators.ts` and wired to `src/components/ValidatorForm.tsx` with field-level `aria-invalid` and inline error messaging:

| Field | Validation Rules & Boundaries |
| :--- | :--- |
| **Service Name** | Required; 3–48 characters; must start with a lowercase letter; lowercase letters, digits, and single hyphens only (no `--`, no leading/trailing `-`). |
| **Semantic Version** | Required; strict SemVer (`MAJOR.MINOR.PATCH` with optional prerelease/build metadata); rejects leading `v` prefix and leading zeros (e.g., `01.0.0`). |
| **Endpoint URL** | Required; valid absolute URL with no whitespace; `http://` or `https://` only; `https://` strictly enforced when targeting `staging` or `production`. |
| **Service Port** | Required whole integer within unprivileged range `1024`–`65535`. |
| **Timeout (ms)** | Required whole integer; minimum `500 ms`; upper boundary depends on target environment (`30000 ms` dev, `15000 ms` staging, `10000 ms` production). |
| **Rate Limit (req/min)** | Required whole integer between `10` and `10000` inclusive. |
| **Release Owner Email** | Required; valid email syntax with 2+ character TLD; max `254` characters. |
| **SHA-256 Checksum** | Required; exactly 64 hexadecimal characters (`0–9`, `a–f`). |
| **Release Notes** | Optional; maximum `280` characters. |

---

## 5. Running Tests

Unit tests are powered by **Vitest** (`vitest.config.js`, `jsdom` environment) and cover valid inputs, invalid/boundary cases across every field, SHA-256 generation, `localStorage` persistence, and runtime environment/define configuration:

```bash
# Run the full test suite once
npm test

# Run tests in watch mode
npm run test:watch
```

Test files:
- `tests/validators.test.ts`
- `tests/envConfig.test.ts`

---

## 6. Running the Project Locally

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`

### Install Dependencies

```bash
npm install
```

### Development Server

```bash
# Run in development mode on port 3000
npm run dev

# Run in staging mode on port 3000
npm run dev:staging
```

### Multi-Environment Builds

```bash
# Development build -> dist/development (with sourcemaps)
npm run build:dev

# Staging build -> dist/staging (with sourcemaps)
npm run build:staging

# Production build -> dist/production (no sourcemaps, split chunks)
npm run build:prod
```

### Type-Check & Preview

```bash
# TypeScript static type-check
npm run lint

# Preview production or staging build locally
npm run preview
npm run preview:staging
```
