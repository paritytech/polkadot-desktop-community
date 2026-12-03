import { toast } from '@/shared/components';
import { useTranslation } from '@/shared/translation';

/**
 * Success toast shared by the add-widget panels. The toast offers a "View"
 * action that shows the board.
 */
export const useWidgetAddedToast = (onViewDashboard: VoidFunction) => {
  const { t } = useTranslation();

  return (title: string) => {
    toast.success({
      title,
      action: {
        label: t('feature.dashboard.addWidget.toast.viewAction'),
        onClick: onViewDashboard,
      },
    });
  };
};
