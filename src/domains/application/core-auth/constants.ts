/**
 * Login is product-scoped traffic, but the user signs in before any product is
 * open. The host therefore keeps one pseudo-product provider of its own to carry
 * sign-in, cancellation, and disconnect — the same allocation dotli makes with its
 * landing auth host (`packages/ui/src/bridge.ts:122`, `:865`).
 *
 * This is the host's name, not the id the core knows it by: the core serves a dotNS name only
 * under the stack's TLD, so callers pass the name through the core's `parseProductId`
 * first. It is the host's own identity rather than a resolvable app, and the id it
 * gives scopes the core's account derivation, storage, and permissions, so it MUST NOT
 * be changed casually once a session exists.
 */
export const HOST_AUTH_PRODUCT_ID = 'polkadot-desktop.dot';
