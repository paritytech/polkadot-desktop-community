import * as v from 'valibot';

// Wire-format Valibot schemas for the product manifest format (v1).
// These schemas validate JSON arriving across the dotNS trust boundary — every
// manifest the host parses MUST pass parsing here before any downstream use.

// SemVer tuple: [major, minor, patch, build?]
// `build` is an opaque string (e.g. commit hash, CI build id).
// 4-tuple variant is listed first so the union matches the longer shape before
// falling back to the 3-tuple — otherwise the build identifier would be dropped.
export const semVerSchema = v.union([
  v.tuple([v.number(), v.number(), v.number(), v.string()]),
  v.tuple([v.number(), v.number(), v.number()]),
]);

export type SemVer = v.InferOutput<typeof semVerSchema>;

// Formats the Host can actually render. An unknown `format` does NOT make the
// product undiscoverable — the icon degrades to a placeholder while the product
// stays launchable. So the wire schema accepts any string here and renderability
// is gated at draw time via `manifestService.isRenderableIconFormat`.
export const RENDERABLE_ICON_FORMATS = ['jpeg', 'png'] as const;
export type RenderableIconFormat = (typeof RENDERABLE_ICON_FORMATS)[number];

// Icon — raw Bulletin-chain CID + format hint.
export const iconSchema = v.object({
  cid: v.string(),
  format: v.string(),
});

export type Icon = v.InferOutput<typeof iconSchema>;

// Root manifest — product-wide metadata. Lives at the dotNS base name under the
// `manifest` text-record key.
export const rootManifestSchema = v.object({
  $v: v.literal(1),
  displayName: v.string(),
  description: v.string(),
  icon: iconSchema,
});

export type RootManifest = v.InferOutput<typeof rootManifestSchema>;

// Common fields shared by every executable manifest.
const commonExecutableFields = {
  $v: v.literal(1),
  appVersion: semVerSchema,
};

// App manifest — full-screen SPA. No fields beyond the common ones.
export const appManifestSchema = v.object({
  ...commonExecutableFields,
  kind: v.literal('app'),
});

export type AppManifest = v.InferOutput<typeof appManifestSchema>;

// Widget manifest — dashboard-mounted SPA with a dimensions hint.
export const widgetManifestSchema = v.object({
  ...commonExecutableFields,
  kind: v.literal('widget'),
  description: v.optional(v.string()),
  dimensions: v.object({
    height: v.array(v.number()),
    width: v.optional(v.number()),
  }),
});

export type WidgetManifest = v.InferOutput<typeof widgetManifestSchema>;

// Worker manifest — background JS process. `includes` declares which user-facing
// surfaces it serves. Both flags are optional and default to `false`: a worker
// that declares neither exposes no Pocket/Chat affordance and runs purely as
// background logic, but still launches (RFC pocket-modality § Adding a card).
// RFC-0024 § Declaring what a worker accepts. Optional: a worker without it
// receives no queries at all and still serves whatever `includes` declares, so
// every manifest published before this key stays valid. The declaration names
// query *shapes* only — never answerable content — which is what keeps the
// query space open while bounding the recipient set.
// The four categories the wire carries, so a product declares in the same terms a
// delivery arrives in. RFC-0027 § Registration: an unrecognized member is ignored
// rather than rejecting the manifest, so unknown entries are dropped here instead
// of failing the parse. Absent and empty mean the same thing.
export const attachmentCategorySchema = v.picklist(['audio', 'video', 'image', 'file']);

export const workerQuerySchema = v.object({
  text: v.optional(v.boolean(), false),
  attachment: v.optional(
    v.pipe(
      v.array(v.unknown()),
      v.transform(entries => entries.filter(entry => v.is(attachmentCategorySchema, entry))),
    ),
    [],
  ),
});

export const workerManifestSchema = v.object({
  ...commonExecutableFields,
  kind: v.literal('worker'),
  entrypoint: v.string(),
  includes: v.object({
    chat: v.optional(v.boolean(), false),
    pocket: v.optional(v.boolean(), false),
  }),
  // Kept raw so a malformed section never drops the worker; `pocketService.pocketCardsOf` applies its shape and every rule.
  pocket: v.optional(v.unknown()),
  query: v.optional(workerQuerySchema),
});

export type WorkerManifest = v.InferOutput<typeof workerManifestSchema>;

// Executable manifest — discriminated union over `kind`.
export const executableManifestSchema = v.variant('kind', [appManifestSchema, widgetManifestSchema, workerManifestSchema]);

export type ExecutableManifest = v.InferOutput<typeof executableManifestSchema>;
