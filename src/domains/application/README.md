# application

The `application` domain owns the cross-cutting plumbing every other domain and feature leans on: the active deployment
environment, the dashboard layout, the app's theme, whether this install went through the intro, the imperative command
bus, the Statement Store transport, and the Papp (Polkadot mobile) host bridge.

It is the seam between the host shell (Electron or web) and the rest of the renderer. Anything that crosses that seam — a
command-bus invocation, a Papp adapter handshake, a statement-store submission, an environment switch, a dashboard
mutation — passes through here.

## Vocabulary

### Environment

- **Environment** — A named, end-to-end deployment of the Polkadot stack: a People chain (statement-store), a Bulletin
  chain, an Asset Hub hosting the dotNS resolver contract, and the identity backend that drives push notifications. One
  environment is active at a time. Full contract: [`environment/README.md`](./environment/README.md).
- **EnvironmentId** — String discriminator persisted in `localStorage`. Current values: `previewnet`, `paseo-next`,
  `paseo-next-v2`.

### Commands

- **Command** — A serializable imperative request that crosses a feature boundary without a direct import. Features
  publish commands; other features (or domain use cases) subscribe. `commandsService` is the registry; identifiers are
  declared per-consumer. Used when DI slots/pipelines don't fit because the call is fire-and-forget across an opaque
  boundary.

### Statement Store

- **Statement Store** — A pallet on the People chain that stores small authenticated, expiring payloads. The application
  domain treats it as a generic transport: features (`chat`) submit and read statements without
  knowing chain topology. Exposed via `statementStoreAdapter` and a `lazyClient` that defers People-chain connection until
  first use.
- **SubmitErrorInfo** — Normalized error shape surfaced to features after a submission attempt; `useSubmitError` is the
  React binding.
- **Local allowance** — the current-period `Resources.StatementStoreAllowances` slot authorising _this device's_ statement
  account (`DeviceIdentity.statementAccountPublicKey`) to submit statements. Granted and renewed only by the paired mobile
  client; the desktop can only read it. Say "local allowance" for this device's grant and "product allowance" for the
  per-product slot-account grant owned by `domains/product` — never just "the allowance".
- **Slot period** — the daily bucket a local allowance is keyed by: `floor(epochSeconds / 86400)`, device clock.
- **`localAllowanceUseCase.readLocalAllowance`** — the uncached read of the above. Returns `null` for "cannot tell" (storage
  item absent / read failed), which callers must never collapse into `false`. The _renewal flow_ that reacts to a `false` is
  not owned here — it is runtime state, and lives in the `allowance-renewal` aggregate.

### Core auth

Host-side half of the TrUAPI core's sign-in. The core owns the session; this module owns the one wire call that starts a
pairing.

- **Host auth product** — The pseudo-product the host opens for itself to carry sign-in, because login is product-scoped
  traffic but the user signs in before any product is open. `HOST_AUTH_PRODUCT_ID` is the host's name, and
  the core's `parseProductId` gives the id the stack serves it under. That id scopes the core's account derivation, storage
  and permissions — so the name is not a cosmetic string.
- **`coreAuthGateway.requestLogin`** — `core-auth/gateway.ts`. Encodes an `Account/request_login` frame, posts it on an
  already-open provider, and resolves the core's outcome. The pairing deeplink itself arrives separately, as an `AuthState`
  emission. Reached through `sessionUseCase.requestCoreLogin`, never directly — a gateway may not sit on the domain barrel.

### TURN credentials

- **TURN credentials** — The relay servers, opaque username and password, and lifetime (`ttl`, seconds) the identity
  backend issues at `/api/v1/turn/issue` (`TurnCredentials`).
- **Backend token** — The identity backend's JWT, got by signing a challenge with this device's statement key. It is used
  for one issue and never kept.
- **Client proof** — The base64 signature over `SHA256(challenge bytes ‖ public key ‖ SHA256(body))` that
  `/api/v1/auth/token` checks.
- **Reuse window** — Half the credential's lifetime, during which a read returns the cached credentials.
- **`turnUseCase.readTurnCredentials`** — The entry point; the caller supplies the device's statement key.

### Theme

The app's own appearance, which the shell, the OS bridge and the TrUAPI theme callback
all read from one place.

- **Theme preference** — what the user picked: `light`, `dark`, or `system`. Use this
  word for the choice.
- **Variant** — what the preference resolves to once the OS is consulted (`light` /
  `dark`). Everything that paints wants the variant; only the settings control wants
  the preference, which is why `Theme` carries both.
- **Theme name** — the named palette (`berlin`, `tokyo`, `lisbon`, `malta`),
  orthogonal to light/dark.
- **`themeResource`** — one live read for all three. Re-derived on any change: a write
  to the settings row (`liveQuery` re-emits, so a writer never announces itself), or
  the OS switching while the preference is `system`.
- **`readTheme` / `saveThemePreference` / `saveThemeName`** — `theme/resource.ts`, beside
  the resource, so every access to the `themeSettings` row goes through one module.
  `readTheme` serves the one caller that cannot use a hook (the TrUAPI theme callback is
  a generator the core drives); the writes are what `useSetThemePreference` /
  `useSetThemeName` bind to.

Persisted in the app database as a single `themeSettings` row, alongside everything
else the app stores. Reads are async, so the first paint uses the defaults resolved
against the OS until the row comes back. Values are validated on read: the row is a
trust boundary, and an unknown palette must not reach the UI kit.

### Intro

- **Intro** — the walkthrough the onboarding shows a first-time user before sign-in. Use this word; not "tutorial",
  "wizard" or "tour".
- **Intro completed** — this install has been through the intro to the sign-in step. Stored in `localStorage` under
  `polkadot_intro_completed`, so it survives logout and is wiped by "reset app data". It is install-wide, not per
  user. The development settings can clear it to show the intro again, and a signed-in user with it cleared may open
  the onboarding.
- **`useIntroCompleted` / `useCompleteIntro` / `useResetIntro`** — the read (`null` until the stored value is read),
  the write and the clear.
- **`readIntroCompleted`** — the read for the one caller that cannot use a hook (the `/onboarding` route loader).

### Papp provider

> **Retired as the session authority.** The TrUAPI core owns the user session; the `truapi-runtime` aggregate is the single
> place that reports it. What remains below is live only as the **P2P/device-sync identity source**: `loadDeviceIdentity` and
> `loadUserIdentity` read key material that only host-papp's V2 pairing persists. Nothing else may read a session from it.
> Removed in Task 12 of the core cutover, once the core can serve the same identity.

- **PAPP** (Polkadot Application) — A third-party host expecting a stable surface from the shell: host metadata, a lazy
  chain client, the statement-store, and per-product localStorage. `usePappProvider` mounts that surface for the
  consuming feature.

### Web3 Summit gate

- **Web3 Summit gate** — A boot-time switch driven by the `w3s_gate_mode` Remote Config parameter that governs how the
  app behaves during/after the Web3 Summit. `web3SummitGateService` is a pure interpreter of an already-read
  `Web3SummitGateMode`; reading the parameter (and applying the default) happens at the composition root (`bootstrap.ts`).
- **Web3SummitGateMode** — The mode union: `VERIFICATION_DISABLED`, `VERIFICATION_ENABLED` (default when absent/invalid),
  `VERIFICATION_ENABLED_SKIPPABLE`, `W3S_ENDED`. `isW3sEnded` is the only consumed predicate today — when the mode is
  `W3S_ENDED` the app renders the ended screen instead of booting.

### Dashboard layout

- **Board** — The main dashboard's one arrangement of cards: `GRID_COLS` columns, no row limit, every card packed upward.
- **Pack** — Move every card up until it touches another card or the top edge, so the board has no gaps above a card.
  Every change to the board and every read of it leaves the board packed.
- **Stored main row** (`DashboardLayoutRow`, read as `StoredMainLayout`) — The persisted record of the main dashboard,
  read as a board and a list: what cards appear on the home dashboard, their positions and per-widget sizes, and the
  favourites (`favorites`) beside them. Backed by Dexie (`dashboardLayoutDb`). A row saved before the board carries its
  cards in several groups; reading stacks them into one board. A row saved before the favourites list carries them in
  folder cards; reading lifts their items into the list.
- **Favourites** — The ordered list of favourite ids (product base names and native ids) beside the board. Its order is
  the one the dashboard's favourites row and the Favorites SPA read and write through
  `favoritesUseCase.reorderFavorites`.
- **DashboardCard** — A placed card on the board. Its payload is opaque: `kind` selects the handlers that render it, and
  the domain stores the rest verbatim.
- **Widget size** — A card's `{ w, h }` footprint on the board; `w` is always `CARD_WIDTH` (the domain narrows any wider
  card it reads, places or resizes) and `h` is one of the size variants `WidgetSizeIconVariant` (small, medium, large: 2, 4
  and 8 rows).
- **Widget size hints** (`WidgetSizeHints`) — the set of sizes a widget declares it supports, as `{ height }` of size ids 1, 2
  and 4. A manifest's `width` and a `0` height are not read. `dashboardLayoutService.sizeHintsToVariants` / `sizeHintsToLayoutRules` interpret these into this domain's
  variants and resize bounds. This is the dashboard's own input contract — the product manifest happens to produce a
  compatible shape, but the `manifest` concept itself stays in `@/domains/product`; features bridge the two.
- **Cards / favourites use cases** — Cross-source flows (add, resize, remove, arrange, clean up, favorite, reorder) that read
  the dashboard through `readMainDashboard`, change it with the dashboard-layout service and write it through
  `saveMainDashboard`.
  Every layout write goes through these use cases.

## Scope

This domain owns:

- The environment registry, its persisted active id, and the one-time legacy `endpointMode` migration.
- The command bus (`commandsService`) and the `Command` shape.
- The Statement Store transport (`statementStoreAdapter`, `lazyClient`) and the submission-error surface.
- The Papp host provider and its legacy-state migrations.
- The Web3 Summit gate: the `w3s_gate_mode` interpretation and its default policy.
- The dashboard layout: schema, persistence, layout service, and the use cases that mutate it.
- The app's theme: the theme preference and the theme name, persisted in the `themeSettings` row, and the variant they
  resolve to.
- Whether this install went through the intro (the `polkadot_intro_completed` flag), install-wide and kept across logout.
- Getting TURN credentials for this device from the identity backend.

## Boundaries

This domain does **not** own:

- **Environment switching as a user action.** Reading the active id is here; writing it (with the hard-reload side
  effect) is the `network-settings` aggregate and the onboarding/settings UI.
- **Network connectivity.** Chains, typed clients, and RPC are `@/domains/network`. This domain consumes lazily-built
  clients, never connects directly.
- **The product entity.** Names, icons, manifests, archives, sandbox lifecycle — all in `@/domains/product`. The
  dashboard stores references to products; it does not define them.
- **UI.** Dashboard chrome, drag-and-drop interactions, the Papp container shell, and command-driven modals are features
  and widgets. This domain emits the data they render and accepts the mutations they dispatch.

## References

- [`environment/README.md`](./environment/README.md) — Per-environment endpoints and the active-id selection model.
- [`@/domains/network`](../network/README.md) — Where chain clients (consumed lazily by the statement-store and Papp
  surfaces) actually live.
- [Identity backend API](https://previewnet.substrate.dev/dub/docs) — The `/api/v1/auth/*` and `/api/v1/turn/issue`
  routes TURN credentials are read from.
- [project-structure.md](../../../docs/code/project-structure.md) — Layer model and the domain file-contract rules this
  domain follows.
