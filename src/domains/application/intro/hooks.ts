import { useAction, useRead } from '@/shared/hooks';

import { completeIntro, introCompletedResource, resetIntro } from './resource';

/** Whether this install went through the intro; `null` until the stored flag is read. */
export const useIntroCompleted = (): Nullable<boolean> => {
  const { data, fulfilled } = useRead(introCompletedResource, { params: {} });

  return fulfilled && data !== undefined ? data : null;
};

/** Records that this install went through the intro; call `run()` with no argument. */
export const useCompleteIntro = () => useAction<void, void>(completeIntro);

/** Clears the record that this install went through the intro; call `run()` with no argument. */
export const useResetIntro = () => useAction<void, void>(resetIntro);
