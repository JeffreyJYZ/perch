# Wave 1 split — file ownership

**Before anything else: load the `crust` skill (`skill crust`).** It is the API reference for the
framework this app is built on — capability grants, `window.crust.invoke`, `window.capture`, the
`testing` namespace, `crust doctor`/`build` behaviour and the gotchas that cost hours. A lane that
codes against the scaffold alone guesses at an API that is already documented.

Six lanes share wave 1. `src/protocol.ts` is the backend/page contract and is frozen; this file is
the *file* contract, so nobody edits a file another lane owns.

| lane | owns | reads |
| --- | --- | --- |
| provider | `src/agent/provider.ts`, `src/agent/provider/*.ts`, `src/agent/provider.test.ts` | `src/protocol.ts` |
| store | `src/store/**` (sessions JSONL, settings, keychain), `src/store/*.test.ts` | `src/protocol.ts` |
| loop | `src/agent/loop.ts`, `src/agent/loop/*.ts`, `src/agent/tools/**`, `src/agent/permission.ts`, `src/rpc.ts`, `main.ts`, `src/agent/*.test.ts` | the provider and store modules' *exported signatures*, which they publish on the board when first written |
| page shell | `public/index.html`, `public/style.css`, `public/ui/app.js`, `public/ui/state.js`, `public/ui/poll.js` | `src/protocol.ts` |
| page transcript | `public/ui/transcript.js`, `public/ui/markdown.js` | `src/protocol.ts`, `ui/app.js`'s mount convention |
| page controls | `public/ui/sidebar.js`, `public/ui/composer.js`, `public/ui/approval.js`, `public/ui/settings.js` | `src/protocol.ts`, `ui/app.js`'s mount convention |

## Exported signatures — publish, do not guess

`provider.ts`:
```ts
export interface Wire { baseUrl: string; apiKey: string; model: string }
export function streamChat(wire: Wire, messages: unknown[], tools: unknown[], signal: AbortSignal):
  AsyncGenerator<{ type: "text" | "reasoning"; text: string } | { type: "tool_calls"; calls: { id: string; name: string; args: string }[] } | { type: "done"; usage?: unknown }>
export function listModels(wire: Pick<Wire, "baseUrl" | "apiKey">): Promise<ModelInfo[]>
```

`store/session.ts`:
```ts
export function list(): SessionMeta[]
export function create(worktree: string, title: string): SessionMeta
export function open(id: string): { meta: SessionMeta; items: Item[] }
export function append(id: string, event: AgentEvent): void      // assigns seq, writes one line
export function since(id: string, cursor: number): Poll
export function rename(id: string, title: string): SessionMeta
export function remove(id: string): void
```

`store/settings.ts`:
```ts
export function read(): Settings            // keyStored filled from keychain
export function save(patch: Partial<Settings> & { apiKey?: string }): Settings
```

A lane whose signature must differ says so on the board **before** writing, and the loop lane is the
one that adapts: serialising the backend is the slow path, so the loop bends, not the others.

## Page module convention

`public/ui/app.js` is the only entry point `index.html` loads. It imports every other module and
calls `mount(root, ctx)` on each, in this order: `state`, `poll`, `sidebar`, `transcript`,
`composer`, `approval`, `settings`. Each module exports exactly:

```js
export function mount(root, ctx) { … }   // root: its own element; ctx: { invoke, subscribe, state, command }
```

- `ctx.invoke(name, args)` is `window.crust.invoke("app", name, args)` with the error already
  surfaced as a `note` in the transcript.
- `ctx.subscribe(fn)` registers a listener for state changes; `ctx.state.set(key, value)` notifies.
- A module never reaches into another module's DOM. Cross-module actions go through `ctx.command`
  (`"session.new"`, `"prompt.send"`, `"approval.answer"`, `"settings.save"`), which `app.js` routes.
- Every module must render from `ctx.state` alone, so a reload can rebuild the page from the
  session list and a transcript without any in-memory leftovers.

Publish that page convention on the board once `ui/app.js` exists; the other two page lanes code
against it and may ask for one extra `ctx` hook rather than adding a global.
