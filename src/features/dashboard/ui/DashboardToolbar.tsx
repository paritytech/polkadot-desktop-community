import { Button } from '@/shared/components';
import { Grid2x2PlusIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

type DashboardToolbarProps = {
  onAddWidget: VoidFunction;
};

export const DashboardToolbar = ({ onAddWidget }: DashboardToolbarProps) => {
  const { t } = useTranslation();
  const addWidgetLabel = t('feature.dashboard.addWidget.title');

  return (
    <div
      className="flex w-full shrink-0 items-center justify-end px-2 pb-2"
      role="toolbar"
      aria-label={t('feature.dashboard.toolbar.ariaLabel')}
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label={addWidgetLabel}
        data-testid={TEST_IDS.dashboardAddWidgetButton}
        icon={<Grid2x2PlusIcon className="-scale-y-100" />}
        onClick={onAddWidget}
      >
        {addWidgetLabel}
      </Button>
    </div>
  );
};
