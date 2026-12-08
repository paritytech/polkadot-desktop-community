import { createFileRoute } from '@tanstack/react-router';

import { ApplicationSettings } from '@/features/settings';

export const Route = createFileRoute('/_app/settings/development/application')({
  component: ApplicationSettings,
});
