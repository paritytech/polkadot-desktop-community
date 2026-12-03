import * as v from 'valibot';

import { database } from '@/shared/database';

import { type NameListRow, nameListRowSchema } from './schemas';

const table = database.dotnsNameLists;

/** The stored row, or `null` when there is none or it no longer has the current shape. */
async function get(id: string): Promise<NameListRow | null> {
  const result = v.safeParse(nameListRowSchema, await table.get(id));
  return result.success ? result.output : null;
}

async function put(row: NameListRow): Promise<void> {
  await table.put(row);
}

export const nameListRepository = {
  get,
  put,
};
