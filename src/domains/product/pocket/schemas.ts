import { RendererNode } from '@parity/truapi';
import * as v from 'valibot';

export const pocketCardDefinitionSchema = v.object({
  id: v.string(),
  title: v.string(),
  preview: v.string(),
  startsCovered: v.optional(v.boolean()),
  back: v.optional(v.pipe(v.string(), v.nonEmpty())),
});

export const pocketSectionSchema = v.object({
  cards: v.array(pocketCardDefinitionSchema),
});

export type PocketCardDefinition = v.InferOutput<typeof pocketCardDefinitionSchema>;

// The encode/decode round trip rejects unknown tags and tokens, missing child lists and negative sizes.
// It also coerces primitives, so a valid face comes back normalized rather than verbatim.
export function parseCardFace(bytes: Uint8Array): RendererNode | null {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the codec's encoder is the validator: it throws on any value it cannot encode as a RendererNode
    return RendererNode.dec(RendererNode.enc(value as RendererNode));
  } catch {
    return null;
  }
}
