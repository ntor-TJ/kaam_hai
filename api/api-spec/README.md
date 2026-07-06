# @workspace/api-spec

The **OpenAPI 3.1 contract** (`openapi.yaml`) — the single source of truth for the API. Orval
generates two consumers from it.

## Codegen
```bash
pnpm --filter @workspace/api-spec run codegen
```
This runs Orval + typechecks the libs. It produces:
- **`api/api-client-react`** — typed React-Query hooks + a `customFetch` mutator (used by the
  mobile app *and* the admin web app).
- **`api/api-zod`** — Zod schemas (used by the API server, e.g. the health route).

## Rules
- **Keep `info.title: Api`** — Orval output paths depend on it.
- **One path key per URL.** Add methods (`get`/`post`/`delete`) under the same path; a duplicate
  path key silently clobbers the first and breaks codegen.
- Give request/response bodies **named component schemas** (avoid inline anonymous objects that
  collide in the Zod client).
- After editing the spec: run codegen, then `pnpm run typecheck`.
- Windows: prefix with `ESBUILD_BINARY_PATH=<win32 esbuild.exe>` (Orval loads the TS config via esbuild).

See [`docs/API.md`](../../docs/API.md) for the human-readable endpoint + error reference.
