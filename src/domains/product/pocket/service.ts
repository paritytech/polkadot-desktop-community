import { RendererNode } from '@parity/truapi';
import * as v from 'valibot';

import { type WorkerExecutable } from '../product/manifest/types';

import { type PocketCardDefinition, pocketSectionSchema } from './schemas';
import { type PocketCardEntry, type PocketLink } from './types';

const MAX_CARD_ID_BYTES = 256;
const MAX_CARD_TITLE_BYTES = 256;

// The core's `is_display_unsafe` and `is_identifier_unsafe` in `host-rust-core` `rust/crates/truapi/src/platform.rs`.
// `@parity/truapi-host` 0.33 exports neither to web hosts, so these copies MUST follow those lists. A title is screened
// by the display expression alone (`validate_chat_name`). An id is screened by both (`normalize_chat_identifier`).
const DISPLAY_UNSAFE_CHARACTER = /[\p{Cc}\u061C\u200B\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/u;
const IDENTIFIER_UNSAFE_CHARACTER =
  // eslint-disable-next-line no-misleading-character-class -- the class matches each variation selector on its own, which is the point: an id holding one is rejected
  /[\u00AD\u200C\u200D\u2060-\u2064\uFE00-\uFE0F]|(?! )\p{White_Space}/u;

const POCKET_APP_PROTOCOL = 'polkadotapp:';
const POCKET_LINK_PROTOCOLS = [POCKET_APP_PROTOCOL, 'polkadot:'];
// The RFC (pocket-modality § Adding a card) makes `add` and `open` act alike: a card already present is opened, any other
// is offered.
const POCKET_LINK_ADD_ACTIONS = ['add', 'open'];

const WHITE_SPACE = /\p{White_Space}/u;

// Rust's `str::trim` strips `White_Space`; `String.prototype.trim` also strips U+FEFF and keeps U+0085. A walk from
// both ends, not an anchored regex: `\p{White_Space}+$` backtracks quadratically over an inner whitespace run. Every
// `White_Space` code point is in the BMP, so stepping by code unit steps by code point.
function trimWhiteSpace(value: string): string {
  let start = 0;
  while (start < value.length && WHITE_SPACE.test(value.charAt(start))) start++;

  let end = value.length;
  while (end > start && WHITE_SPACE.test(value.charAt(end - 1))) end--;

  return value.slice(start, end);
}

// A walk, not `replace(/^\/+|\/+$/g, '')`, which backtracks quadratically over an inner run of slashes.
function trimSlashes(value: string): string {
  let start = 0;
  while (start < value.length && value.charAt(start) === '/') start++;

  let end = value.length;
  while (end > start && value.charAt(end - 1) === '/') end--;

  return value.slice(start, end);
}

function utf8Length(value: string): number {
  return new TextEncoder().encode(value).length;
}

function normalizeCardId(raw: string): string | null {
  const id = trimWhiteSpace(raw).normalize('NFC');
  if (id === '') return null;
  if (utf8Length(id) > MAX_CARD_ID_BYTES) return null;
  if (DISPLAY_UNSAFE_CHARACTER.test(id) || IDENTIFIER_UNSAFE_CHARACTER.test(id)) return null;

  return id;
}

function normalizeCardTitle(raw: string): string | null {
  const title = trimWhiteSpace(raw).normalize('NFC');
  if (utf8Length(title) > MAX_CARD_TITLE_BYTES) return null;
  if (DISPLAY_UNSAFE_CHARACTER.test(title)) return null;

  return title;
}

// All or nothing: one malformed definition, one id that fails the core's identifier rule, one title that fails its
// display-name rule, or one repeated id drops every card of the worker.
function pocketCardsOf(worker: Nullable<WorkerExecutable>): PocketCardDefinition[] {
  if (worker?.includes.pocket !== true) return [];

  const section = v.safeParse(pocketSectionSchema, worker.pocket);
  if (!section.success) return [];

  const ids = new Set<string>();
  const cards: PocketCardDefinition[] = [];
  for (const definition of section.output.cards) {
    const id = normalizeCardId(definition.id);
    const title = normalizeCardTitle(definition.title);
    if (id === null || title === null || ids.has(id)) return [];

    ids.add(id);
    cards.push({ ...definition, id, title });
  }

  return cards;
}

function parsePocketLink(url: string): PocketLink | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  // A non-special scheme keeps its host's case, so `POCKET` is lower-cased here.
  if (!POCKET_LINK_PROTOCOLS.includes(parsed.protocol) || parsed.hostname.toLowerCase() !== 'pocket') return null;

  const action = trimSlashes(parsed.pathname);
  // The RFC's `polkadotapp://pocket` opens the Pocket and ignores its arguments.
  if (action === '') return { action: 'collection' };
  if (!POCKET_LINK_ADD_ACTIONS.includes(action)) return { action: 'unsupported' };

  const productId = (parsed.searchParams.get('product') ?? '').trim();
  // The id can reach host copy, so it gets the same screen as a declared card id.
  const cardId = normalizeCardId(parsed.searchParams.get('card') ?? '');
  if (productId === '' || cardId === null) return { action: 'unsupported' };

  return { action: 'add', productId, cardId };
}

// `polkadotapp:` is the Pocket's scheme, so a URL under it that is not a Pocket link opens nothing and is dropped.
// It is decided by the scheme `new URL` reads, as `parsePocketLink` does, not by a string prefix: the parser strips tabs,
// newlines and leading control characters, so a prefix check misses `polkadot\tapp://…`. A string it cannot parse is not dropped here.
function isDroppedPolkadotAppUrl(url: string): boolean {
  let protocol: string;
  try {
    protocol = new URL(url.trim()).protocol;
  } catch {
    return false;
  }

  return protocol === POCKET_APP_PROTOCOL && parsePocketLink(url) === null;
}

function cardDefinitionOf(worker: Nullable<WorkerExecutable>, cardId: string): PocketCardDefinition | null {
  return pocketCardsOf(worker).find(card => card.id === cardId) ?? null;
}

// The order the native hosts stack cards in.
function inCollectionOrder(entries: PocketCardEntry[]): PocketCardEntry[] {
  return entries.toSorted((left, right) => left.addedAt - right.addedAt);
}

function encodeFace(face: RendererNode): Uint8Array {
  return RendererNode.enc(face);
}

function decodeFace(bytes: Uint8Array): RendererNode | null {
  try {
    return RendererNode.dec(bytes);
  } catch {
    return null;
  }
}

export const pocketService = {
  pocketCardsOf,
  cardDefinitionOf,
  parsePocketLink,
  isDroppedPolkadotAppUrl,
  normalizeCardId,
  inCollectionOrder,
  encodeFace,
  decodeFace,
};
