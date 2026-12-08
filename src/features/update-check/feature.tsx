import { createFeature } from '@/shared/feature';
import { settingsApplicationSectionsSlot } from '@/features/settings';

import { AutoUpdateSettings } from './ui/AutoUpdateSettings';

export const updateCheckFeature = createFeature({
  name: 'app/update-check',
});

updateCheckFeature.inject(settingsApplicationSectionsSlot, {
  order: 1,
  render: () => <AutoUpdateSettings />,
});
