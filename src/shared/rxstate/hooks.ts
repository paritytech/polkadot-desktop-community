import { useCallback, useSyncExternalStore } from 'react';
import { useObservable } from 'react-rx';

import { type RxState } from './state';

/**
 * Reads the state, or the part `select` picks from it, and returns it with the state's `set`.
 *
 * With `select` the hook re-renders only when the selected part changes by `Object.is`, and it
 * does so synchronously rather than deferred. `select` may close over props; it must return a
 * stable reference for an unchanged state (a primitive, a stored entry, a module constant),
 * since a fresh object on every call never settles.
 */
export function useRxState<T>(state: RxState<T>): readonly [T, RxState<T>['set']];
export function useRxState<T, S>(state: RxState<T>, select: (value: T) => S): readonly [S, RxState<T>['set']];
export function useRxState<T, S>(state: RxState<T>, select?: (value: T) => S): readonly [T | S, RxState<T>['set']] {
  const selecting = select !== undefined;
  const whole = useObservable(state.value$, state.get, { disabled: selecting });

  const subscribe = useCallback(
    (onChange: VoidFunction) => {
      if (!selecting) return () => {};
      const subscription = state.value$.subscribe(onChange);
      return () => subscription.unsubscribe();
    },
    [state, selecting],
  );
  const selected = useSyncExternalStore(subscribe, () => (select ? select(state.get()) : state.get()));

  return [selecting ? selected : whole, state.set] as const;
}
