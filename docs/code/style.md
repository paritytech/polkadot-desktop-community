# Code style

Most rules below are enforced by ESLint (`eslint.config.js`) — `npm run lint` to check, `npm run lint:fix` to auto-fix.

## Files and tests

- Source: camelCase (`createQueryResource.ts`). React components: PascalCase (`HomeButton.tsx`).
- Unit tests co-located as `*.spec.ts`.
- DOM/React tests co-located as `*.test.tsx`, using `@testing-library/react` with `happy-dom`.
- Inside a domain, what a file _is_ decides whether it gets a spec: `service.ts` and `$usecase/*.ts` always, `resource.ts` /
  `repository.ts` / `schemas.ts` never — see [domain-development.md § Testing](./domain-development.md#testing) for the rule
  and its reasons. One consequence worth spelling out: a resource `key` and its cache `map` computing different strings silently
  strands `invalidate()`, and the defense is calling the same key function in both places, not a spec.
- A resource serves its builder-declared `.mock(fn)` in every unit test (`vitest.setup.js` sets the execution environment to
  `test`). That mock is the resource's default shape, not a scenario: to assert an exact flow on chosen inputs, call
  `resource.instead(fn)` inside the test and return what that case needs, including a rejection or a stream you push to. `instead`
  outranks the mock, applies to every read of that resource for the rest of the test, and is undone after each test. The same
  `afterEach` — `resetExecutionEnvironment()` — empties every resource's cache and returns every `RxState` to its initial value, so
  a test never inherits a value the previous one produced and never observes a cache that is already warm when it means to wait
  for a read.
- Avoid `vi.mock` at all cost. It replaces a module for everyone who imports it, so the test no longer exercises the wiring it
  claims to cover, and a stub that drifts from the real signature keeps passing (a hook that returned a value synchronously on
  every render hid a real bug in `useObservable`'s subscribe-on-commit timing). Design the code so a test can hand it a double
  through the language instead: a collaborator arrives as a **parameter with a default** (`fn(input, deps = realDeps)`), a
  factory takes its adapters as arguments, a resource is driven with `instead`, a DI identifier with `registerHandler`, and a
  library boundary with the in-memory or fake implementation the library itself ships (`createInMemoryStatementStore`,
  `fake-indexeddb`). If none of those reach the seam, the seam is missing — add the parameter rather than the mock. The only
  `vi.mock` that has earned its place is one that cuts a genuine host boundary the code cannot take as an argument (Electron
  IPC, a native module, the module graph cycle behind a barrel), and it says why in a comment right above it.
- A `useRead` resource re-renders when it settles, a tick after mount, often from a hook deep in the subtree. Assert synchronously and that settle warns `not wrapped in act`. Await it: `await screen.findBy…` / `await waitFor(() => expect(...))` flushes the settle inside `act`, even an invisible one, for the whole subtree. Don't mock the child's read hook to dodge it, and don't drain a bare microtask (`await act(async () => {})`). When the test itself triggers the update, wrap that call in `act(() => ...)`.
- No tests for CSS files or for styles. A spec never reads a stylesheet, and a test never asserts a class name, an inline style or a computed style for how something looks. A test asserts behaviour: what the user can do and what the code reports. How a change looks is checked in the running app (the `run-app` skill), and a stylesheet is checked by building it. _Why:_ the owner, on a spec that checked a theme stylesheet and on colour-class assertions in a renderer test: "please stop writing tests for css files and styles in general, it's increatably stupid".

## Imports

- Use the `@/` alias for `src/` — relative imports across layers are forbidden.
- Inline type imports: `import { type Foo } from '...'` — never a separate `import type` line.
- Remove unused imports/variables; prefix intentionally unused args with `_`.
- Max **25** module imports per file (type imports excluded).

## TypeScript

- Use `type`, not `interface`.
- No classes. The one exception is a test double for a platform constructor the code under test calls with `new` (`RTCPeerConnection`, `ResizeObserver`): there is no function form that satisfies it. Production code has no such case.
- String-literal enums.
- No `as` assertions in production code. If unavoidable, disable the rule on that line with a justification. Tests and `**/mocks/*.ts` are exempt.
- Array type: `T[]`, not `Array<T>`.
- Use the global `Nullable<T>` / `NullableMap<T>` from `src/shared/types/`.
- DI identifiers follow `local-rules/enforce-di-naming-convention` (see `di.md`).

## Comments

**The test: a comment must carry what the code cannot.** If deleting it loses nothing a reader could recover by reading the code itself, delete it. Code is the description of _what_ happens and is kept honest by the compiler and the tests; a comment is not, so it earns its place only by holding information that has nowhere else to live.

Write a comment when it is one of these:

- **Why, not what** — the constraint that forced this shape: a spec/RFC clause, an upstream bug, a protocol quirk, or the reason the obvious approach does not work. The reader can see the code; they cannot see what you rejected.
- **An assumption or invariant the code relies on but cannot enforce locally** — a guarantee the caller must uphold, a required ordering, an expectation about chain or peer behavior. Example: `src/features/call/state/callActivity.ts:5` records that a single active call is assumed.
- **A temporary state or deferral** — a workaround, a migration half-done, a branch that exists only for an old client. **It MUST name the condition that removes it**, in the existing form: `// TODO(<scope>): <what> when <condition>`. A deferral with no exit condition is not a comment, it is rot — finish it in this branch (`docs/claude/architecture-checklist.md § Complexity`).
- **TSDoc on a public surface** — a `/**` block on something exported through a domain / aggregate / feature `index.ts`, describing the contract for callers who will never open the file. Not on internal helpers.

Do not write a comment that:

- **Restates the code** (`// increment the counter`, `// map over products`) — this is the common case and it is always deletable.
- **Explains a name that should be renamed instead.** Fix the name; the comment is a workaround for it.
- **Records history** — who changed it, what it used to be, a ticket it came from. Git owns that, and unlike the comment, git stays correct.
- **Is commented-out code.** Delete it.
- **Is a section banner or divider.** A file that needs internal signposting is a file that should be split.

Not every line needs the full context of the system around it. When in doubt, leave it out — an absent comment costs a reader one lookup; a stale one sends them the wrong way and nothing in CI will ever catch it.

## JS patterns

- No `for..in` — use `for..of`.
- No `.forEach(arrow)` — use `for..of`.
- No `console.log`. Console levels: `console.debug` is the verbose-diagnostics level (e.g. WebRTC traces) — it is
  silenced app-wide in production builds at startup (`silenceDebugConsole` from `@/shared/logger`, wired in
  `src/index.tsx`); `console.info` / `warn` / `error` are meaningful output and stay in every build.
- Non-UI files: `function` declarations.
- React components: arrow functions.
- A producer with discrete states exposes **one** `onXChange(status)` callback over a typed union, not several narrow boolean callbacks (`onIdle` + `onError` + …). One callback keeps a single source of truth and lets the producer report every state it owns (including the "active" one a split API tends to omit).
- Do not use manual bytes arrays checks and offsets. use `scale` codecs if it is applicable.

## React

- Function components only, as arrow functions.
- Never the `React` namespace in types — `FC`, not `React.FC`.
- `VoidFunction` over `() => void`.
- `PropsWithChildren<{}>` over manual `type Props = { children: ReactNode }`.
- No inline values in `Context.Provider value={...}` — memoize.
- No curly braces around string literals in JSX props/children.

# Tailwind

- Avoid using px units in Tailwind classes, use default grid values instead.
- All tailwind classes outside JSX must be wrapped in `cnTw` call for correct ordering and parsing.
- Do not extract Tailwind classes into a variable or a shared constant.
- The vertical unit is 4 px: heights, line heights and the vertical padding of controls and rows are multiples of it.
- A control takes its height from the control scale: `h-control` / `size-control` (32 px) for a standalone control, `h-control-sm` / `size-control-sm` (24 px) for a control inside another control or the small size of a shared control. No other height on a control. The exceptions are the call screen's round call controls (56 and 64 px), built large for a call UI, marks that are not stepped controls (a 16 px radio mark, a 20 px chip or switch track), the 20 px tab close mark inside a tab segment, and the controls of a product-drawn tree (below). The `control` keys name heights only: `h-`, `min-h-` and `size-control(-sm)`, never `p-`, `m-`, `gap-` or `w-`.
- The type steps, set in `src/index.css`, each carry their line height (size/line in px): `text-2xs` 11/16, `text-xs` 12/16, `text-sm` 13/20, `text-base` 14/20, `text-lg` 16/24, `text-xl` 18/24, `text-2xl` 24/32, `text-3xl` 32/40, `text-4xl` 48/56. Pick the step by role: `2xs` caps labels and counters, `xs` captions, `sm` control and UI text, `base` reading text, `lg` titles, `xl` large titles, `2xl` page headings, `3xl`/`4xl` display, never by a pixel size. No `leading-*` except `leading-none` on a single glyph in a fixed box, no arbitrary `text-[…]` or `leading-[…]`.
- The app's type and spacing grid wins over any design source. A screen ported from another product (such as dot.li) or from a mockup takes the type step its role calls for, and puts every vertical size, gap and padding on the 4 px rhythm and every control on the control scale. Never copy the source's raw pixel sizes or line heights. Check the size the source actually renders at, not its base token: dot.li steps its chrome type down one size on desktop. _Why:_ the owner, on a popover ported with dot.li's literal values: "font grid should be strict across app".
- The app's colours come in two layers. Layer 1 is the design system's tokens, `--ds-*` in
  `src/shared/theme/designSystem.css`, the published values for each palette and mode. Layer 2 is the app's
  `chrome-*` tokens in `src/shared/theme/chrome.css`: each is a layer-1 token, that token see-through by relative
  colour syntax at `--chrome-see-through` (`oklch(from var(--ds-bg-action-tertiary) l c h / var(--chrome-see-through))`),
  or that token at a fixed alpha, or, for a neutral role (a surface, a field, a fill, a row highlight, a line, the segmented indicator, muted text), that token with its chroma scaled by `--chrome-calm` (`oklch(from var(--ds-bg-surface-main) l calc(c * var(--chrome-calm)) h)`, where `--chrome-calm` is `1` on `:root`, so light mode is not calmed, and a `:root.dark` block sets its dark value and the segmented indicator's dark fill, the only per-mode values in `chrome.css`, because the light indicator, the tinted white `--ds-bg-surface-container`, would sink below a dark track), so a dark tinted palette reads calm while its accents (primary text, the primary action, the checked mark, links, status and inverted surfaces) keep their colour, or a mix of them, and never a colour literal, a primitive (`--ds-zinc-950`) or a ramp step (`--ds-ramp-*`), so one
  `:root` block, with its `:root.dark` values beside it, follows every palette and mode. App code draws with `chrome-*`. Layer-1 tokens are drawn directly only
  by a product-drawn tree and the Pocket card, its ground and its own messages (below), and by the theme picker's swatches (`THEME_SWATCHES` in `src/features/theme-toggle/constants.ts`), hex copies of each palette's `--ds-bg-action-secondary`, since the picker shows every palette while the app is in one. A role the chrome has no token for gets a new
  `chrome-*` token. _Why:_ the owner: "i believe theming in app should be layered. 1 layer - basic tokens from design
  system", "all this chrome tokens should be derived from basic tokens", "why chrome-\* tokens considered old? i said
  to you that that's second layer", and on see-through controls: "keep see-through, adopt new tokens and just make
  them less opaque with modern css syntax", and on the tinted palettes: "tonned themes are too saturated, please settle them down. not every component, but large surfaces should definetelly be calmer", and on the controls left saturated on the calmed surfaces: "direction is correct, but you don't see a full picture", and on the light palettes calmed with them: "why did you make light themes more settle as well? id did not asked for this, i was talkina bount dark themes", and on the light pill: "i believe that in light theme segmented control pill should be a tilted white. text on it should be dark".
- A product-drawn tree (`src/widgets/RendererTree`) is the one place the design system's tokens and the mobile hosts' metrics win over the app's grid and colours. Its text takes the type the iOS host draws each style in, set in the widget's `constants.ts`: the design system's families (Inter, and Manrope for the headline and title) from the font files the iOS host ships, copied into `src/shared/theme/fonts/`, its sizes, and the line height the host actually gets, the font's own line height offset by a quarter of the difference to the style's; its colours take the design system's themes, the `--ds-*` properties of `src/shared/theme/designSystem.css`, as does the Pocket card's ground (`src/features/pocket/ui/PocketCardFrame.tsx` and the kept-face cover in `PocketCardItem.tsx`); a host may pin a tree to one design-system theme with `RendererTree`'s `theme` prop (the `data-ds-theme` attribute), and the Pocket card pins Berlin Night on every face, its ground and its own messages, so a card looks the same in every app theme; and its button and text field are the widget's own components with the mobile sizes (44 pt high, `2.75em`), the button's label in the system font at 17 px as the host's plain `Text` is, and every rounded shape (a background, a border, the button, the Pocket card) has SwiftUI's continuous corner, drawn as `corner-shape: superellipse(1.4)` at 1.25 times the radius, never `@/shared/components`. Every size in it is `em` of the font size it inherits from its host, one em standing for the 16 pt a product authors against, except an `Image` with no `Width` or `Height` of its own, which draws at its natural pixel size. The tree sets no font size of its own: the host sets the scale on the element it puts the tree in. The chat and input hosts put `text-base` on it, so a tree draws from 14 px, and cap its width at the phone's, `max-w-90.25`; the Pocket card frame sets a font size that follows the card's width (16 px at 361 px). The values are copied from `paritytech/polkadot-app-design-system`, its iOS package `polkadot-app-design-system-ios` and the iOS host in `paritytech/host-rust-core`, and each cites its source. The type steps, the control scale and the bullet above do not apply inside it. _Why:_ a product authors one face for every host, so desktop lays it out and colours it as the phone does. The owner: "clearly custom rendering should have own set of components, copy them from ios android", then "Mobile metrics, keep Geist", "please source tokens from https://github.com/paritytech/polkadot-app-design-system", "Copy values, cite tokens" and "Colors too", and later, on a Pocket card set beside the phone's: "i beg you to reproduce it pixel perfect", which replaced the earlier "keep Geist", and on the Pocket card: "for pocket please fix theme for renderer to berlin night. it should be optional prop on render tree", and on the tree sizing itself from its container's width: "it should be set from parent, renderer should implicitelly follow it. keep it for pocket card, abstract away into parent. in chat it clear as day that parent container of render tree should have text-base css class so everything will go from 14px font size".
- The Pocket card frame (`src/features/pocket/ui/PocketCardFrame.tsx`) is a pass as Apple Wallet draws one: its width comes from its host, and its own lengths are `em` from one font size that follows that width (16 px at 361 px, the face's metric): the iOS card's 24 pt radius and its 234 pt height as a minimum, so a face that fills the card keeps its spacing and a taller face makes a taller card. Never a fixed pixel height or an aspect ratio. The card and its face scale as one and sit off the 4 px grid. What the app draws on the card (a failure message, a retry button) keeps the app's type steps and control scale. _Why:_ the owner: "it's cards, avia tickets, tickets in general, they should scale proportionally", "i explicitelly asked you to not hardcode aspect ratio", "apple wallet is reference" and, on a card whose height came from its face alone, "you broke the card, all the spacings got collapsed": products author faces to fill the iOS card, so its height stays as the minimum.
- Reuse UI by composing components, never by sharing pieces of another component's implementation. A repeated look is a component that wants extracting: give it a name, props, and a single owner, then use it in both places. Copying its class string, importing its class constant, or passing a `className` that reproduces it spreads one visual decision across files that nothing keeps in sync.

## Icons

- A loader inside content, such as in a Pocket card's rail while its product's worker draws, in a list row or in a field, is `LoaderCircleIcon` from `@/shared/icons` with `animate-spin`, sized and coloured like any icon. The `Spinner` of `@/shared/components` draws the Polkadot petal mark and belongs only to a screen that waits for the app or a product to start (`ProductLoadingScreen`, onboarding). _Why:_ the owner, on the petal mark beside a Pocket card's title: "why the fuck loader for worker again is polkadot logo, it should be spinner".
- A UI icon is imported from `@/shared/icons`: a lucide icon by its `<PascalName>Icon` name, a custom icon by its `<PascalName>Icon16` name (`import { XIcon, SettingsIcon16 } from '@/shared/icons'`). Nothing else imports `lucide-react` or an icon file. This rule is checked in review, not by lint: the owner chose to keep `eslint.config.js` as it is. A feature may map a value it owns to the icon that shows it (a widget size or an attachment kind to its icon); a map from icon names to components stays ruled out, as does an `Icon` wrapper component.
- `src/shared/icons/index.ts` re-exports each icon a call site uses: a lucide icon by its `<PascalName>Icon` export of `lucide-react`, a custom icon as `<PascalName>Icon16` from its file in `src/shared/icons/images/`. An icon no call site uses is not exported; no check enforces it, since knip treats every `index.ts` as an entry. _Why the suffix:_ a custom icon may keep a lucide name (`settings`) while lucide call sites use the lucide one.
- A lucide icon is used as lucide draws it, never redrawn. A custom icon is the app's own drawing on the 16 px grid, kept only where lucide has no close match; an icon that lucide draws closely comes from lucide. _Why:_ the owner: "check custom icons and if there are very similar ones from lucide - replace". The owner, on the redraw of lucide icons: "revert all lucide icons to the lucide implementation, all custom icons should stay as they are today".
- Size and colour come from `className` (`size-4`, and a text colour through `currentColor`). A lucide icon's line weight may be set with `strokeWidth`.
- An icon is decorative: `lucide-react` sets `aria-hidden="true"` on an icon with no accessible prop, and every custom file's root carries it, which `icons.spec.ts` requires. A call site that needs the icon read out passes `aria-hidden={false}` with its label.
- An icon that points toward the start or end of the text flow (a back or forward chevron) carries `rtl:-scale-x-100` at its call site. _Why:_ `dir` mirrors layout but never the content of an SVG, so a back chevron would keep pointing left in Arabic.
- A custom icon is drawn to this spec: a 16 px grid, a 1.5 px line with round caps and joins and no fills, and every anchor on a quarter pixel (`k + 0.25`, `k + 0.75`) inside `1.75`–`14.25`, so the line is crisp on 2x screens at 16 px. A dot is a 0.01 segment, never a zero-length one, which svgo drops, or an `r="0.75"` circle for a larger dot. `src/shared/icons/icons.spec.ts` enforces it, and `src/shared/icons/images/LICENSE-lucide` stays beside the custom icons, which derive from lucide's shapes.
- A custom icon is named after its shape, the way lucide names its own, never after where the app uses it. _Why:_ `@/shared` is domain-agnostic, so a name like `widget-size-small` leaks dashboard vocabulary into it.
- A UI icon renders bare, never inside a filled box (an `AppIcon` tile, a `bg-*` square or circle around it). The slot it sits in sets its size and colour: `SurfaceHeader.Icon` (20 px beside a title alone, 32 px with a description, muted), `List.Icon`, `MenuRow`; outside a slot the call site sets them with `className`. A filled tile frames only an app's or a product's identity: its image, or the glyph that stands in for a missing image. _Why:_ the owner, on the icon tiles in headers and settings: "Unify icons too. Remove this stupid container and just render ixon with proper color and size".
- A `Button` takes its icon through its `icon` prop, never as a child. The prop renders the icon before the label at 16 px. Any icon inside a button narrows its start padding by 4 px, by 8 px on a `ghost` button, which has no fill to frame the gap (a `condensed` button keeps its padding, already as tight as its top inset), so the icon side looks as wide as the label side; the icon keeps the label's colour unless the call site colours it. A button with only an icon is an `IconButton`. _Why:_ the owner: "in buttons icon should be inserted by special icon prop that inserts it in corect slot. why? because for icon ther eshould be special reduced padding, so it will look optically balanced".

## i18n

- No string literals in JSX. Use `react-intl`. Stories and tests are exempt.

## Feature / Resource conventions

- Feature names: `domain/feature`.
- Resources use the builder pattern ending in `.build()`, and every one declares a `.mock(fn)` (`project-structure.md` § Domain, `resource.ts`).
- `immer`'s `produce` only for nested immutable updates — not for flat objects.
- Slots define extension points for feature UI injection (see `di.md`).
