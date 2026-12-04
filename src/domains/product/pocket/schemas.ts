import * as v from 'valibot';

const pocketCardDefinitionSchema = v.object({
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
