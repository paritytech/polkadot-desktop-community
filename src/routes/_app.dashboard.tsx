import { createFileRoute } from '@tanstack/react-router';

import { Dashboard } from '@/features/dashboard';

type DashboardSearch = {
  page?: number;
};

const parseDashboardSearch = (search: Record<string, unknown>): DashboardSearch => {
  const rawPage = search['page'];
  if (rawPage === undefined || rawPage === null || rawPage === '') {
    return {};
  }

  const parsed = typeof rawPage === 'number' ? rawPage : Number(rawPage);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return {};
  }

  return { page: parsed };
};

const DashboardRoute = () => <Dashboard />;

export const Route = createFileRoute('/_app/dashboard')({
  validateSearch: parseDashboardSearch,
  component: DashboardRoute,
});
