import { useState } from 'react';

// The flow is fixed when the screen mounts, whatever the stored flag does afterwards: the sign-in step records the
// intro as completed, and that must never turn the open screen into "returning".
export const useStartsWithIntro = (introCompleted: Nullable<boolean>): Nullable<boolean> => {
  const [latched, setLatched] = useState<Nullable<boolean>>(null);

  if (latched === null && introCompleted !== null) {
    setLatched(!introCompleted);
  }

  return latched ?? (introCompleted === null ? null : !introCompleted);
};
