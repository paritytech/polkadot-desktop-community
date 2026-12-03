// A root manifest can change after it was read, so a sync reads a listed label's again once a day has passed.
export const MANIFEST_RECHECK_AFTER_MS = 24 * 60 * 60 * 1000;

// Root manifests read in one block. A read holds its block pinned, so a chunk stays small.
export const MANIFEST_CHUNK = 32;
