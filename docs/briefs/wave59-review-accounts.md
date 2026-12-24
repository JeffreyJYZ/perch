# Wave 59 — review comments with Git init, and provider accounts

**Load `crust` and `modern-web-guidance` first.** HEAD `e283812`. Two lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| review | `public/ui/review-pane.js`, `review-pane-core.js`, `review-pane.css`, new `src/store/review-comments.ts`, new `src/rpc/review.ts`, new `src/store/git-init.ts`, `src/protocol/commands.ts` (review/git block), `src/rpc/extra.ts` wiring, tests | Review pane |
| accounts | `public/ui/provider-pane.js`, new `public/ui/provider-accounts.js`, `src/store/keychain.ts`, `src/store/settings.ts` + new `settings-providers.ts`, `src/rpc.ts`/`src/rpc/settings-patch.ts`, `src/rpc/extra.ts` (provider block), tests | Providers and accounts |

## review

- Each file row in the review pane gains a comment control: a popover textarea, Enter to add, Escape to
  cancel, and the row shows `N comments`. Comments persist per session and path in
  `<dataDir>/review/<session>.json` through `review.comments {id, path, op:"list"|"add"|"remove", text?, at?}`;
  an empty comment refuses `review.comments needs text`, an unknown session refuses
  `review.comments needs a known session`, and a corrupt file reads as no comments rather than throwing.
- `git.init {id}` runs `git init` in that session's worktree only when it has no `.git`; an existing repo
  refuses `git.init needs a folder without a repository`. The pane draws `Create Git repo` only when the
  session reports no repository and requires a second press; the runner is injectable so tests never spawn.
- Tests: adding two comments returns two and a reopen lists them; remove deletes one; empty text refuses;
  git.init calls the injected runner once and a second press without confirmation does nothing; an existing
  repo refuses verbatim.

## accounts

- Settings stores a provider list `providers: [{ name, baseUrl }]` plus `activeProvider`, and the keychain
  account becomes `apiKey:<provider name>` while the legacy `apiKey` keeps working for the single-provider
  file. Switching a provider saves the active name, shows its base URL and its own key state; adding a
  provider asks for a name and URL, removing one refuses when it is the last.
- The provider pane draws a select of providers plus Add / Remove, and its existing catalogue fills the
  active provider's URL. A stored key is never read into the DOM; Check and Save operate on the active
  provider only.
- Tests: a legacy settings file with one baseUrl reads as a single provider named `Default`; adding a second
  writes it and switches active; removing the last refuses; switching changes the keychain account used for
  the next write (injected keychain), and the legacy account is read when no provider list exists.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the comment file shape, the git.init refusal, the provider/account shapes,
and the four exit codes.
