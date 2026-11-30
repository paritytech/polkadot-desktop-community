import { type IdentityDisclosureReview, type PermissionDecision } from '@parity/truapi-host';

import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

import { PermissionRequestModal } from './PermissionRequestModal';

type Props = {
  review: IdentityDisclosureReview;
  onDecide: (decision: PermissionDecision) => void;
  onDismiss?: VoidFunction;
};

/**
 * The core's review before a product learns the user's primary username (`account.get_user_id`).
 * `review.productId` is the requesting product.
 */
export const IdentityDisclosureModal = ({ review, onDecide, onDismiss }: Props) => {
  const { t } = useTranslation();

  return (
    <PermissionRequestModal
      identifier={review.productId}
      title={t('feature.productRuntime.review.identityDisclosure.title')}
      subtitle={t('feature.productRuntime.review.identityDisclosure.subtitle')}
      warning={t('feature.productRuntime.review.identityDisclosure.warning')}
      denyLabel={t('feature.productRuntime.review.deny')}
      allowLabel={t('feature.productPermissions.permissionRequest.allowOnce')}
      dialogTestId={TEST_IDS.identityDisclosureDialog}
      allowTestId={TEST_IDS.identityDisclosureAllow}
      allowAlways={{
        label: t('feature.productPermissions.permissionRequest.allowAlways'),
        testId: TEST_IDS.identityDisclosureAllowAlways,
        onAllow: () => onDecide('AllowAlways'),
      }}
      onAllow={() => onDecide('AllowOnce')}
      onDeny={() => onDecide('Deny')}
      onDismiss={onDismiss}
    />
  );
};
