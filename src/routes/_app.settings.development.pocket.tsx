import { createFileRoute } from '@tanstack/react-router';

import { PocketFacePreview } from '@/features/pocket';

export const Route = createFileRoute('/_app/settings/development/pocket')({
  component: PocketFacePreview,
});
