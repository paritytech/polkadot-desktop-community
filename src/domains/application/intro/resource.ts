import { createQueryResource } from '@/shared/resource';

import { introRepository } from './repository';

export const introCompletedResource = createQueryResource()
  .request(() => introRepository.readCompleted())
  .mock(() => false)
  .build();

// Invalidated so the next read returns the stored flag, whatever the entry's age.
export function completeIntro(): Promise<void> {
  introRepository.writeCompleted();
  introCompletedResource.invalidateAll();

  return Promise.resolve();
}

export function resetIntro(): Promise<void> {
  introRepository.clearCompleted();
  introCompletedResource.invalidateAll();

  return Promise.resolve();
}
