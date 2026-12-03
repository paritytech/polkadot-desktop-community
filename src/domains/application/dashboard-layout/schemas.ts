import * as v from 'valibot';

import { type DashboardCardPayload } from './types';

// Opaque content payload: only `kind` is the domain's contract; everything else
// passes through verbatim, a stored folder card included, which `mainFromStored` lifts.
const contentCardPayloadSchema = v.objectWithRest({ kind: v.string() }, v.unknown());

export const parseDashboardCardPayload = (value: unknown): DashboardCardPayload | null => {
  const result = v.safeParse(contentCardPayloadSchema, value);
  if (!result.success) return null;
  return result.output;
};
