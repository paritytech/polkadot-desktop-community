import { useState } from 'react';

type Retained = { scope: string; keys: string[] };

/**
 * Every key seen in `keys` since `scope` last changed, in the order first seen. Keeps a list row on screen after its
 * key leaves the input. The result keeps its identity while no key is added and the scope is unchanged, and contents
 * are compared, so `keys` may be a new array on every render.
 *
 * @param keys Keys the list currently shows
 * @param scope Subject of the list; a change starts the retained keys afresh
 */
export function useRetainedKeys(keys: readonly string[], scope: string): string[] {
  const [retained, setRetained] = useState<Retained>({ scope, keys: [...new Set(keys)] });

  if (retained.scope !== scope) {
    setRetained({ scope, keys: [...new Set(keys)] });
  } else {
    const added = keys.filter(key => !retained.keys.includes(key));

    if (added.length > 0) {
      setRetained({ scope, keys: [...retained.keys, ...new Set(added)] });
    }
  }

  return retained.keys;
}
