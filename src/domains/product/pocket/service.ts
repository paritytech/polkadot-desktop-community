import * as v from 'valibot';

import { type WorkerExecutable } from '../product/manifest/types';

import { type PocketCardDefinition, pocketSectionSchema } from './schemas';
import { type PocketLink } from './types';

const MAX_CARD_ID_BYTES = 256;

// The RFC screens a card id as the core's `normalize_chat_identifier` does: `is_identifier_unsafe` and
// `is_display_unsafe` in `host-rust-core` `rust/crates/truapi/src/platform.rs`. `@parity/truapi-host` 0.33 exports no
// such function to web hosts, so this copy MUST follow that list.
const UNSAFE_CARD_ID_CHARACTER =
  // eslint-disable-next-line no-misleading-character-class -- the class matches each variation selector on its own, which is the point: an id holding one is rejected
  /[\p{Cc}\u00AD\u061C\u200B-\u200D\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFE00-\uFE0F\uFEFF\u{E0000}-\u{E007F}]|[^\S ]/u;

const POCKET_LINK_PROTOCOLS = ['polkadotapp:', 'polkadot:'];

function normalizeCardId(raw: string): string | null {
  const id = raw.trim().normalize('NFC');
  if (id === '') return null;
  if (new TextEncoder().encode(id).length > MAX_CARD_ID_BYTES) return null;
  if (UNSAFE_CARD_ID_CHARACTER.test(id)) return null;

  return id;
}

// All or nothing: one malformed definition, one unsafe id or one repeated id drops every card of the worker.
function pocketCardsOf(worker: Nullable<WorkerExecutable>): PocketCardDefinition[] {
  if (worker?.includes.pocket !== true) return [];

  const section = v.safeParse(pocketSectionSchema, worker.pocket);
  if (!section.success) return [];

  const ids = new Set<string>();
  const cards: PocketCardDefinition[] = [];
  for (const definition of section.output.cards) {
    const id = normalizeCardId(definition.id);
    if (id === null || ids.has(id)) return [];

    ids.add(id);
    cards.push({ ...definition, id });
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

  const action = parsed.pathname.replace(/^\/+|\/+$/g, '');
  if (action !== 'add') return { action: 'unsupported' };

  const productId = (parsed.searchParams.get('product') ?? '').trim();
  // The id can reach host copy, so it gets the same screen as a declared card id.
  const cardId = normalizeCardId(parsed.searchParams.get('card') ?? '');
  if (productId === '' || cardId === null) return { action: 'unsupported' };

  return { action: 'add', productId, cardId };
}

export const pocketService = {
  pocketCardsOf,
  parsePocketLink,
  normalizeCardId,
};
