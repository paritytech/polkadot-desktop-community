import { AUTOTEST_ENABLED } from '@/shared/autotest';
import { Button, EmptyState, QrCode, Spinner } from '@/shared/components';
import { CircleExclamationPointIcon, SmartphoneIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { useThemeVariant } from '@/domains/application';
import { type PairingCardState } from '../types';

import { OnboardingConnectionPanel } from './OnboardingConnectionPanel';

type Props = {
  card: PairingCardState;
  onRetry: VoidFunction;
};

// Keyed by the sub-state too, so offline → reaching → restored and the two error kinds cross-fade like a kind change.
function contentKeyOf(card: PairingCardState): string {
  switch (card.kind) {
    case 'connection':
      return `connection-${card.state}`;
    case 'error':
      return `error-${card.error}`;
    default:
      return card.kind;
  }
}

const CardContent = ({ card, onRetry }: Props) => {
  const { t } = useTranslation();
  const variant = useThemeVariant();

  switch (card.kind) {
    case 'connection':
      return <OnboardingConnectionPanel state={card.state} onRetry={onRetry} />;
    case 'qr':
      return (
        <div role="img" aria-label={t('feature.onboarding.pairingCode')}>
          <QrCode value={card.deeplink} size={352} theme={variant} />
        </div>
      );
    case 'authenticating':
      return (
        <div data-testid={TEST_IDS.onboardingCompletingPairing} role="status" className="flex flex-col items-center gap-8">
          <Spinner size={120} />
          <p className="text-center text-base font-medium text-fg-secondary">{t('feature.onboarding.completingPairing')}</p>
        </div>
      );
    case 'error':
      return (
        <div data-testid={TEST_IDS.onboardingPairingError} data-error-kind={card.error} className="flex size-full">
          <EmptyState
            icon={card.error === 'noFreeSlots' ? <SmartphoneIcon /> : <CircleExclamationPointIcon />}
            title={
              card.error === 'noFreeSlots' ? t('feature.onboarding.errorNoFreeSlotsTitle') : t('feature.onboarding.errorTitle')
            }
            description={
              card.error === 'noFreeSlots'
                ? t('feature.onboarding.errorNoFreeSlotsDescription')
                : card.reason || t('feature.onboarding.error')
            }
            action={
              <Button variant="primary" size="sm" onClick={onRetry}>
                {t('common.action.retry')}
              </Button>
            }
          />
        </div>
      );
    case 'loading':
      return (
        <div role="status" aria-label={t('feature.onboarding.waitingForCode')}>
          <Spinner size={48} />
        </div>
      );
  }
};

export const PairingCard = ({ card, onRetry }: Props) => (
  <div
    data-testid={TEST_IDS.onboardingQrContainer}
    // Autotest seam: the e2e harness reads the pairing deeplink from here and hands it to a
    // local `truapi-host` signer. `undefined` rather than null/'' so React omits the attribute
    // entirely outside autotest — the harness waits on its presence.
    data-pairing-deeplink={AUTOTEST_ENABLED && card.kind === 'qr' ? card.deeplink : undefined}
    className="box-border flex size-100.5 shrink-0 items-center justify-center rounded-4xl border border-stroke-primary bg-bg-surface-container p-6 shadow-[0_0.0625rem_0.125rem_0_var(--shadow-soft)]"
  >
    <div
      key={contentKeyOf(card)}
      role={card.kind === 'connection' ? 'status' : undefined}
      className="flex size-full items-center justify-center motion-safe:animate-onboarding-swap"
    >
      <CardContent card={card} onRetry={onRetry} />
    </div>
  </div>
);
