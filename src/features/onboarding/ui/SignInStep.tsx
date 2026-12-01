import { CameraIcon, ScanLineIcon, SmartphoneIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';

import { BrandLockup } from './BrandLockup';
import { StepCopy } from './StepCopy';
import { StepRows } from './StepRows';

type Props = {
  returning: boolean;
};

export const SignInStep = ({ returning }: Props) => {
  const { t } = useTranslation();

  return (
    <StepCopy
      title={t('feature.onboarding.signIn.title')}
      description={t('feature.onboarding.signIn.description')}
      lead={
        returning ? (
          <div className="mb-2">
            <BrandLockup />
          </div>
        ) : null
      }
    >
      <StepRows
        rows={[
          { icon: <SmartphoneIcon />, label: t('feature.onboarding.signIn.openApp') },
          { icon: <ScanLineIcon />, label: t('feature.onboarding.signIn.tapScan') },
          { icon: <CameraIcon />, label: t('feature.onboarding.signIn.pointCamera') },
        ]}
      />
    </StepCopy>
  );
};
