import { createBdd } from 'playwright-bdd';

import { expect, test } from '../fixtures/base';
import { VERY_LONG_TIMEOUT } from '../helpers/timeouts';
import { OnboardingPage } from '../page-objects/OnboardingPage';

const { Given, When, Then } = createBdd(test);

Then('the onboarding intro is shown', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await expect(onboarding.step).toHaveAttribute('data-step', 'welcome', { timeout: VERY_LONG_TIMEOUT });
});

When('the user continues through the intro', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await onboarding.reachSignIn();
});

When('the user skips the intro', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await onboarding.skipIntro();
});

Then('the QR code is visible on onboarding screen', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await onboarding.waitForQrCode();
});

Then('the QR code width is at least {int}', async ({ electronApp }, minWidth: number) => {
  const onboarding = new OnboardingPage(electronApp.window);
  const { width } = await onboarding.getQrDimensions();
  expect(width).toBeGreaterThanOrEqual(minWidth);
});

Then('the QR code height is at least {int}', async ({ electronApp }, minHeight: number) => {
  const onboarding = new OnboardingPage(electronApp.window);
  const { height } = await onboarding.getQrDimensions();
  expect(height).toBeGreaterThanOrEqual(minHeight);
});

Given('the QR code is displayed on onboarding screen', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await onboarding.waitForQrCode();
});

When('the user skips onboarding', async ({ electronApp }) => {
  const onboarding = new OnboardingPage(electronApp.window);
  await onboarding.skipOnboarding();
});
