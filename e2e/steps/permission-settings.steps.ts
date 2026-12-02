import { createBdd } from 'playwright-bdd';

import { test } from '../fixtures/test-product-sdk';
import { PermissionSettingsPage } from '../page-objects/PermissionSettingsPage';

const { When, Then } = createBdd(test);

// These steps drive the Settings → Privacy app and permission pages, which answer
// each permission inline: every row carries `TEST_IDS.permissionRow`; answered rows
// hold an Ask/Allow/Deny group, the Web Domains and Alias parent rows hold a count
// button that opens sub-rows with that group. They bind to the test-product-sdk `test` so the same
// scenario can first grant a permission via host-playground (testProductPage) and
// then assert on the settings pages (authenticatedApp.window). Generic settings
// navigation ("the user opens settings", "the user opens the settings page") is
// reused from settings.steps.

When('the user opens the {string} app from the apps settings list', async ({ authenticatedApp }, query: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).openAppFromList(query);
});

Then('the requested permissions list shows {string}', async ({ authenticatedApp }, label: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).expectRequestedPermission(label);
});

When('the user sets the {string} permission to {string}', async ({ authenticatedApp }, label: string, status: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).setRowStatus(label, status);
});

Then('the {string} permission is {string}', async ({ authenticatedApp }, label: string, status: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).expectRowStatus(label, status);
});

Then(
  'the permissions list shows the {string}, {string} and {string} categories',
  async ({ authenticatedApp }, a: string, b: string, c: string) => {
    await new PermissionSettingsPage(authenticatedApp.window).expectCategories([a, b, c]);
  },
);

When('the user opens the {string} permission', async ({ authenticatedApp }, label: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).openPermissionDetail(label);
});

Then('the {string} app is listed for the permission', async ({ authenticatedApp }, query: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).expectAppListed(query);
});

When('the user sets the {string} app to {string}', async ({ authenticatedApp }, query: string, status: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).setRowStatus(query, status);
});

Then('the {string} app is {string}', async ({ authenticatedApp }, query: string, status: string) => {
  await new PermissionSettingsPage(authenticatedApp.window).expectRowStatus(query, status);
});

When('the user opens the alias contexts', async ({ authenticatedApp }) => {
  await new PermissionSettingsPage(authenticatedApp.window).openAliasContexts();
});

Then('the alias contexts list a context', async ({ authenticatedApp }) => {
  await new PermissionSettingsPage(authenticatedApp.window).expectAliasContextListed();
});
