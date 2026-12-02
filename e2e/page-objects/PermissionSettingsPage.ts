import { type Page, expect } from '@playwright/test';

import { TEST_IDS } from '@/shared/test-ids';
import { DEFAULT_TIMEOUT } from '../helpers/timeouts';

/**
 * The per-app and per-permission settings pages under
 * /settings/privacy/{apps,permissions}.
 *
 * These pages are populated only by products that have *requested* a
 * permission, so a test must first drive a product (host-playground) to grant
 * one before any of these pages list anything. See permission-settings.feature.
 *
 * Both pages answer each permission inline. Every row carries
 * `TEST_IDS.permissionRow`. An answered row holds a `group` of `Ask` / `Allow` /
 * `Deny` buttons whose pressed one (`aria-pressed="true"`) is the row's status.
 * The Web Domains and Alias parent rows are disclosure rows instead: they open
 * one sub-row per domain or context through the row itself, a button whose name
 * ends in the count, and those sub-rows hold the Ask/Allow/Deny group. On the
 * app page there is one row per permission, on the permission page one row per
 * app. A row is matched by any text it shows, such as the permission label or
 * the app's address.
 *
 * Rows on the apps list (`ProductListSettingsPage`) and the permission list
 * (`PermissionListPage`) render as `List.Item` buttons with no test-id; they
 * are matched by their visible product/permission text.
 */
export class PermissionSettingsPage {
  constructor(private readonly page: Page) {}

  // --- Apps list (/settings/privacy/apps) -----------------------------------

  /**
   * Filter the apps list to the given query and open the matching app's
   * settings page. The list may also carry default/committed products, so the
   * search box is used to isolate the target row first.
   */
  async openAppFromList(query: string) {
    const search = this.page.getByRole('searchbox');
    await expect(search).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await search.fill(query);

    const row = this.page.getByText(query, { exact: false }).first();
    await expect(row).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await row.click();
  }

  // --- Permission rows (app page and permission page) -----------------------

  private permissionRow(rowText: string) {
    return this.page.getByTestId(TEST_IDS.permissionRow).filter({ hasText: rowText }).first();
  }

  private statusButton(rowText: string, status: string) {
    return this.permissionRow(rowText).getByRole('button', { name: status, exact: true });
  }

  /** Answer a row with the given status (`Ask`, `Allow` or `Deny`). */
  async setRowStatus(rowText: string, status: string) {
    await expect(this.statusButton(rowText, status)).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await this.statusButton(rowText, status).click();
    await this.expectRowStatus(rowText, status);
  }

  /** Assert the row's pressed status is the given one. */
  async expectRowStatus(rowText: string, status: string) {
    await expect(this.statusButton(rowText, status)).toHaveAttribute('aria-pressed', 'true', { timeout: DEFAULT_TIMEOUT });
  }

  // --- Per-app settings page (/settings/privacy/apps/<id>) -------------------

  /** Assert the "Requested permissions" section has a row for the permission. */
  async expectRequestedPermission(label: string) {
    await expect(this.permissionRow(label)).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }

  /** Open the Alias row's disclosure, which lists one row per granted context. */
  async openAliasContexts() {
    const disclosure = this.permissionRow('Alias').getByRole('button', { name: /contexts?$/ });
    await expect(disclosure).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await disclosure.click();
  }

  /** Assert the opened Alias disclosure lists at least one context. */
  async expectAliasContextListed() {
    await expect(this.page.getByRole('group', { name: /^Access for / }).first()).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }

  // --- Permission list (/settings/privacy/permissions) ----------------------

  /** Assert every category heading is rendered on the permission list page. */
  async expectCategories(names: string[]) {
    for (const name of names) {
      await expect(this.page.getByText(name, { exact: false }).first()).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    }
  }

  /** Open a permission's detail page from the grouped permission list. */
  async openPermissionDetail(label: string) {
    await this.page.getByText(label, { exact: true }).first().click();
    await expect(this.page.getByRole('heading', { name: 'Apps', exact: true })).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }

  // --- Permission detail page (apps using the permission) -------------------

  /** Assert an app is listed under the permission's "Apps" section. */
  async expectAppListed(query: string) {
    await expect(this.permissionRow(query)).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }
}
