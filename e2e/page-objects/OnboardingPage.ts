import { type Page, expect } from '@playwright/test';

import { TEST_IDS } from '@/shared/test-ids';
import { type E2eEnvironmentId } from '../helpers/environment';
import { DEFAULT_TIMEOUT, VERY_LONG_TIMEOUT } from '../helpers/timeouts';

export class OnboardingPage {
  constructor(private readonly page: Page) {}

  /** The onboarding stage; its `data-step` names the step on screen (`welcome` … `signIn`). */
  get step() {
    return this.page.getByTestId(TEST_IDS.onboardingStep);
  }

  get continueButton() {
    return this.page.getByTestId(TEST_IDS.onboardingContinue);
  }

  /**
   * Clicks Continue until the sign-in step is on screen. A fresh profile starts at `welcome`, one that reached
   * sign-in once starts at `signIn`, so this is a no-op there. Each round waits for `data-step` to change: the stage
   * swaps after a leave animation that ignores further clicks, so clicking again before the swap would be lost.
   *
   * `<LoadingScreen/>` covers the screen until the core first answers, and for a session restored at boot
   * (`usePairing.ts`'s `bootReconnecting`).
   *
   * It takes one click per intro step, five today (`ONBOARDING_STEPS` in `src/features/onboarding/constants.ts`).
   */
  async reachSignIn() {
    await expect(this.step).toBeVisible({ timeout: VERY_LONG_TIMEOUT });

    for (let round = 0; round < 5; round++) {
      const current = await this.step.getAttribute('data-step');
      if (current === 'signIn') break;
      if (current === null) throw new Error('[onboarding] the onboarding step has no data-step attribute');

      await this.continueButton.click();
      await expect(this.step).not.toHaveAttribute('data-step', current, { timeout: DEFAULT_TIMEOUT });
    }

    await expect(this.step).toHaveAttribute('data-step', 'signIn', { timeout: DEFAULT_TIMEOUT });
  }

  get skipIntroButton() {
    return this.page.getByTestId(TEST_IDS.onboardingSkipIntro);
  }

  /** Clicks Skip on the intro, which jumps straight to the sign-in step. */
  async skipIntro() {
    await this.skipIntroButton.click({ timeout: DEFAULT_TIMEOUT });
    await expect(this.step).toHaveAttribute('data-step', 'signIn', { timeout: DEFAULT_TIMEOUT });
  }

  get qrContainer() {
    return this.page.getByTestId(TEST_IDS.onboardingQrContainer);
  }

  /**
   * The rendered QR matrix.
   *
   * `QrCode` (src/shared/components/QrCode) encodes with the `qrcode` package and
   * paints an `<img>` whose src is a data URL. Matching the data URL specifically is
   * what makes this a QR assertion: the same box also holds a `<Spinner>` (an `<svg>`)
   * while the pairing handshake is in flight, so a looser selector reports success
   * exactly when the QR is absent.
   */
  get qrImage() {
    return this.qrContainer.locator('img[src^="data:image"]');
  }

  get skipButton() {
    return this.page.getByTestId(TEST_IDS.onboardingSkip);
  }

  /**
   * The "Completing pairing…" spinner shown while the wallet's answer is being
   * resolved — the core's `AuthState.Authenticating`. When nightly attestation
   * lags, the pairing wedges here indefinitely instead of redirecting to
   * `/dashboard`; the sign-in helper watches this to abort a stuck attempt early.
   */
  get completingPairing() {
    return this.page.getByTestId(TEST_IDS.onboardingCompletingPairing);
  }

  /**
   * The pairing-failed panel — the core's `AuthState.LoginFailed { reason }`.
   * Carries a `data-error-kind` attribute: `noFreeSlots` is the "Limit Reached"
   * case — the peer reported no free allowance slots (the bot user's daily
   * device-registration budget is exhausted); everything else is `generic`.
   *
   * The kind comes from the core's typed `LoginFailed.kind`: `NoFreeAllowanceSlots`
   * maps to `noFreeSlots` in `src/features/onboarding/service.ts`, and the panel is
   * painted by `PairingCard.tsx`.
   */
  get pairingError() {
    return this.page.getByTestId(TEST_IDS.onboardingPairingError);
  }

  /**
   * The "Limit Reached" flavor of {@link pairingError}. No same-identity retry
   * can clear it within a run — the sign-in helper watches this to fail fast
   * with `PairingLimitError` instead of burning the full navigation timeout.
   */
  get pairingLimitReachedError() {
    return this.page.locator(`[data-testid="${TEST_IDS.onboardingPairingError}"][data-error-kind="noFreeSlots"]`);
  }

  /**
   * Budgeted as a handshake, not as a UI wait, because that is what it is.
   *
   * The container renders with the sign-in step, and the login is requested only on that
   * step (`usePairing.ts`), so this first walks the intro. The image appears only once the
   * core reaches `AuthState.Pairing` (`PairingCard.tsx` shows a spinner until then).
   * Reaching `Pairing` means `requestLogin()` completing against the network, so
   * `DEFAULT_TIMEOUT` is the wrong category of budget — 30s is what an element takes to
   * render, not what a chain takes to answer.
   *
   * `<LoadingScreen/>` covers the screen until the core first answers, and for a session restored at boot
   * (`usePairing.ts`'s `bootReconnecting`). A failed
   * pairing paints the error panel inside this container instead of the image; the
   * sign-in helper watches {@link pairingError} for that.
   */
  async waitForQrCode() {
    await this.reachSignIn();
    await expect(this.qrContainer).toBeVisible({ timeout: VERY_LONG_TIMEOUT });
    await expect(this.qrImage).toBeVisible({ timeout: VERY_LONG_TIMEOUT });
  }

  /**
   * The `polkadotapp://pair?...` deeplink behind the rendered QR, published by
   * `PairingCard.tsx` under autotest mode. Waits on the attribute rather than the
   * image: the QR can be painted a frame before the attribute lands.
   */
  async pairingDeeplink(): Promise<string> {
    await expect(this.qrContainer).toHaveAttribute('data-pairing-deeplink', /^polkadotapp:\/\/pair\?/, {
      timeout: DEFAULT_TIMEOUT,
    });
    const value = await this.qrContainer.getAttribute('data-pairing-deeplink');
    if (!value) throw new Error('[onboarding] pairing deeplink attribute was empty after the wait resolved');

    return value;
  }

  async getQrDimensions() {
    await this.waitForQrCode();

    const box = await this.qrImage.boundingBox();
    if (!box) throw new Error('QR image has no bounding box');

    return { width: box.width, height: box.height };
  }

  /**
   * Skip renders with the sign-in step, not with the QR, so it waits on the intro only:
   * {@link reachSignIn} carries the budget for the stage to appear, and the click and the
   * navigation that follows are ordinary UI waits.
   */
  async skipOnboarding() {
    await this.reachSignIn();
    await this.skipButton.click({ timeout: DEFAULT_TIMEOUT });
    await this.page.waitForURL(/dashboard/, { timeout: DEFAULT_TIMEOUT });
  }

  networkButton(environmentId: E2eEnvironmentId) {
    return this.page.getByTestId(`${TEST_IDS.networkButton}-${environmentId}`);
  }

  /**
   * Assert the onboarding network selector has `environmentId` selected, and that
   * it is the ONLY selected segment. The active segment carries `aria-pressed=true`
   * (the SegmentedControl's `value`, `settings.environmentId`, in `PairingPane.tsx`).
   */
  async expectSelectedEnvironment(environmentId: E2eEnvironmentId) {
    await expect(this.networkButton(environmentId)).toHaveAttribute('aria-pressed', 'true', {
      timeout: DEFAULT_TIMEOUT,
    });
    const selected = this.page.locator(`[data-testid^="${TEST_IDS.networkButton}-"][aria-pressed="true"]`);
    await expect(selected).toHaveCount(1, { timeout: DEFAULT_TIMEOUT });
  }

  /** All environment ids the onboarding picker currently offers (from the `network-button-<id>` testids). */
  async availableEnvironmentIds(): Promise<string[]> {
    const prefix = `${TEST_IDS.networkButton}-`;
    const buttons = this.page.locator(`[data-testid^="${prefix}"]`);
    await expect(buttons.first()).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    const ids: string[] = [];
    const count = await buttons.count();
    for (let i = 0; i < count; i++) {
      const testId = await buttons.nth(i).getAttribute('data-testid');
      if (testId?.startsWith(prefix)) ids.push(testId.slice(prefix.length));
    }
    return ids;
  }

  /** The currently selected environment id, or null if none is pressed. */
  async selectedEnvironmentId(): Promise<string | null> {
    const prefix = `${TEST_IDS.networkButton}-`;
    const pressed = this.page.locator(`[data-testid^="${prefix}"][aria-pressed="true"]`);
    if ((await pressed.count()) === 0) return null;
    const testId = await pressed.first().getAttribute('data-testid');
    return testId ? testId.slice(prefix.length) : null;
  }

  /**
   * Switch to any environment other than the currently selected one and return its id.
   * Triggers a reload, so callers must re-wait for the QR afterwards. Assumes ≥2
   * environments are configured (callers should skip otherwise — CI builds may ship one).
   */
  async switchToDifferentEnvironment(): Promise<string> {
    const ids = await this.availableEnvironmentIds();
    const current = await this.selectedEnvironmentId();
    const target = ids.find(id => id !== current);
    if (!target) throw new Error(`No alternative environment to switch to (available: ${ids.join(', ')})`);
    await this.page.getByTestId(`${TEST_IDS.networkButton}-${target}`).click();
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.page.locator('body')).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    return target;
  }

  /** Assert exactly one environment is selected and it is NOT `environmentId`. */
  async expectSelectedEnvironmentChangedFrom(environmentId: E2eEnvironmentId) {
    const prefix = `${TEST_IDS.networkButton}-`;
    const selected = this.page.locator(`[data-testid^="${prefix}"][aria-pressed="true"]`);
    await expect(selected).toHaveCount(1, { timeout: DEFAULT_TIMEOUT });
    await expect(this.networkButton(environmentId)).not.toHaveAttribute('aria-pressed', 'true', {
      timeout: DEFAULT_TIMEOUT,
    });
  }

  /**
   * Triggers an app reload, so caller must re-wait for QR after calling this.
   */
  async selectEnvironment(environmentId: E2eEnvironmentId) {
    // The picker renders with the sign-in step (`PairingPane.tsx`) but is not clickable
    // before the QR is: `usePairing.ts`'s `networkLocked` disables it while the card is
    // loading or completing a pairing. Waiting for the QR is what makes the click land
    // instead of burning the timeout on a disabled `network-button-<id>`.
    await this.waitForQrCode();

    const button = this.page.getByTestId(`${TEST_IDS.networkButton}-${environmentId}`);
    await expect(button).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await button.click();

    // Network change triggers a full reload — wait for the page to settle
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.page.locator('body')).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }
}
