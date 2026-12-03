import * as v from 'valibot';

// A name list row read back from IndexedDB, which an older build may have written in another shape.

const hexSchema = v.custom<`0x${string}`>(value => typeof value === 'string' && value.startsWith('0x'));

const kindListSchema = v.object({
  listed: v.array(v.string()),
  pending: v.array(v.object({ label: v.string(), checkedAt: v.number() })),
});

export const nameListRowSchema = v.object({
  id: v.string(),
  nameList: v.object({
    stores: v.array(v.object({ address: hexSchema, read: v.number() })),
    labels: v.array(v.string()),
    kinds: v.object({
      app: v.optional(kindListSchema),
      widget: v.optional(kindListSchema),
      worker: v.optional(kindListSchema),
    }),
  }),
  manifests: v.record(v.string(), v.object({ text: v.nullable(v.string()), readAt: v.number() })),
});

export type NameListRow = v.InferOutput<typeof nameListRowSchema>;
