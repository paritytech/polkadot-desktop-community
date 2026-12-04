import LogoIcon from '@/shared/assets/images/logo.svg?jsx';
import { Button } from '@/shared/components';
import { Grid2x2PlusIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

type EmptyDashboardViewProps = {
  onAddWidget: () => void;
};

export const EmptyDashboardView = ({ onAddWidget }: EmptyDashboardViewProps) => {
  const { t } = useTranslation();
  const addWidgetLabel = t('feature.dashboard.addWidget.title');

  return (
    <div className="flex h-full min-h-0 items-center justify-center px-6">
      <section
        data-testid={TEST_IDS.dashboardEmptyState}
        className="flex w-full max-w-89 flex-col items-center rounded-xl p-10 text-center"
      >
        <LogoIcon className="mb-2 h-auto w-70 text-chrome-text" aria-hidden />

        <div className="mb-6 flex w-full flex-col items-center gap-1">
          <p className="text-base font-medium text-chrome-text">{t('feature.dashboard.empty.title')}</p>
          <p className="text-sm text-chrome-muted">{t('feature.dashboard.empty.description')}</p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          aria-label={addWidgetLabel}
          data-testid={TEST_IDS.dashboardEmptyStateAddWidget}
          icon={<Grid2x2PlusIcon className="-scale-y-100" />}
          onClick={onAddWidget}
        >
          {addWidgetLabel}
        </Button>
      </section>
    </div>
  );
};
