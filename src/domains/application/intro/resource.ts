import { createQueryResource } from '@/shared/resource';

import { introRepository } from './repository';

export const introCompletedResource = createQueryResource()
  .request(() => introRepository.readCompleted())
  .mock(() => false)
  .build();

// Invalidated so the next mount of the onboarding reads the stored value, not the cached one.
export function completeIntro(): Promise<void> {
  introRepository.writeCompleted();
  introCompletedResource.invalidateAll();

  return Promise.resolve();
}
