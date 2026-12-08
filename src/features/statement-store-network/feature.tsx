import { createFeature } from '@/shared/feature';
import { settingsApplicationSectionsSlot } from '@/features/settings';

import { TestnetSettings } from './ui/TestnetSettings';

export const statementStoreNetworkFeature = createFeature({
  name: 'statement-store/test-network-select',
});

statementStoreNetworkFeature.inject(settingsApplicationSectionsSlot, {
  order: 0,
  render: () => <TestnetSettings />,
});
