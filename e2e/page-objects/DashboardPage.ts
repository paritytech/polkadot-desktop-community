import { type Page, type TestInfo, expect } from '@playwright/test';

import { TEST_IDS } from '@/shared/test-ids';
import { colorModeButton } from '../helpers/colorMode';
import { DEFAULT_TIMEOUT, LONG_TIMEOUT } from '../helpers/timeouts';

export class DashboardPage {
  constructor(private readonly page: Page) {}

  get userButton() {
    return this.page.getByTestId(TEST_IDS.userButton);
  }

  async expectSignedOut() {
    await expect(this.userButton).toHaveAccessibleName('Connect account', { timeout: DEFAULT_TIMEOUT });
  }

  get quickChatButton() {
    return this.page.getByTestId(TEST_IDS.quickChatButton);
  }

  get userSettingsAction() {
    return this.page.getByTestId(TEST_IDS.userSettingsAction);
  }

  get editModeToggle() {
    return this.page.getByTestId(TEST_IDS.dashboardEditModeToggle);
  }

  get addWidgetButton() {
    return this.page.getByTestId(TEST_IDS.dashboardAddWidgetButton);
  }

  async toggleEditMode() {
    await this.editModeToggle.locator('button').click({ timeout: DEFAULT_TIMEOUT });
  }

  async openAddWidgetModal() {
    await this.addWidgetButton.click({ timeout: DEFAULT_TIMEOUT });
  }

  get homeButton() {
    return this.page.getByTestId(TEST_IDS.homeButton);
  }

  async navigateToDashboard() {
    if (this.page.url().includes('dashboard')) return;
    await this.homeButton.click({ timeout: DEFAULT_TIMEOUT });
    await this.page.waitForURL(/dashboard/, { timeout: DEFAULT_TIMEOUT });
  }

  async waitForDashboard() {
    await this.page.waitForURL(/dashboard/, { timeout: DEFAULT_TIMEOUT });
    await this.page.waitForLoadState('domcontentloaded', { timeout: DEFAULT_TIMEOUT });
  }

  async clickUserButton() {
    await this.userButton.click({ timeout: DEFAULT_TIMEOUT });
  }

  /**
   * Switch to a specific color mode. The toggle moved out of the top bar into
   * Settings → Appearance, so this navigates there, picks the option,
   * then returns to the dashboard for any follow-up assertions.
   * Labels follow the appearance redesign (PR #744): Device / Day / Night
   * (formerly System / Light / Dark).
   */
  async setTheme(theme: 'Day' | 'Night' | 'Device') {
    await this.openSettings();
    await this.page.waitForURL(/settings/, { timeout: DEFAULT_TIMEOUT });

    const appearanceLink = this.page.getByRole('link', { name: 'Appearance' });
    await expect(appearanceLink).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await appearanceLink.click();

    const themeOption = colorModeButton(this.page, theme);
    await expect(themeOption).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await themeOption.click();

    await this.navigateToDashboard();
  }

  async openQuickChat() {
    await this.quickChatButton.click({ timeout: DEFAULT_TIMEOUT });
  }

  async openSettings() {
    await this.clickUserButton();
    await expect(this.userSettingsAction).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await this.userSettingsAction.click();
  }

  async takeScreenshot(testInfo: TestInfo, name: string) {
    const screenshot = await this.page.screenshot();
    await testInfo.attach(name, { body: screenshot, contentType: 'image/png' });
  }

  // --- Layout & cards ---------------------------------------------------------

  get grid() {
    return this.page.getByTestId(TEST_IDS.dashboardGrid).first();
  }

  get emptyState() {
    return this.page.getByTestId(TEST_IDS.dashboardEmptyState);
  }

  get productWidgets() {
    return this.page.getByTestId(TEST_IDS.dashboardProductWidget);
  }

  get favoritesRow() {
    return this.page.getByTestId(TEST_IDS.dashboardFavoritesRow);
  }

  get favoriteIcons() {
    return this.favoritesRow.getByTestId(TEST_IDS.dashboardFavoriteIcon);
  }

  /**
   * A brand-new user is seeded a single default product widget (`ensureDefaultDashboard`),
   * so the dashboard is not empty on first run. Remove every top-level widget via its
   * card menu to reach the empty state.
   */
  async removeAllWidgets() {
    // The card ••• menu trigger is opacity-0 until hover, but still hit-testable;
    // force the click so Electron's draggable header can't swallow the pointer.
    for (let guard = 0; guard < 10; guard++) {
      const trigger = this.page.getByTestId(TEST_IDS.dashboardWidgetMenuTrigger).first();
      if ((await trigger.count()) === 0) break;
      await trigger.click({ force: true, timeout: DEFAULT_TIMEOUT });

      const remove = this.page.getByTestId(TEST_IDS.dashboardWidgetMenuRemove);
      await expect(remove).toBeVisible({ timeout: DEFAULT_TIMEOUT });
      await remove.click();
      await expect(trigger).toBeHidden({ timeout: DEFAULT_TIMEOUT });
    }
  }

  async expectEmptyState() {
    await expect(this.emptyState).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await expect(this.page.getByTestId(TEST_IDS.dashboardEmptyStateAddWidget)).toBeVisible({ timeout: DEFAULT_TIMEOUT });
  }

  async expectProductWidgetVisible() {
    await expect(this.productWidgets.first()).toBeVisible({ timeout: LONG_TIMEOUT });
  }

  async expectFavoriteInRow() {
    await expect(this.favoritesRow).toBeVisible({ timeout: LONG_TIMEOUT });
    await expect(this.favoriteIcons.first()).toBeVisible({ timeout: LONG_TIMEOUT });
  }

  /** The row renders nothing without favourites, so its absence is a count of 0. */
  async expectNoFavoritesRow() {
    await expect(this.favoritesRow).toHaveCount(0, { timeout: DEFAULT_TIMEOUT });
  }

  /** Open the product fullscreen by clicking its icon in the favorites row. */
  async openFirstFavoriteIcon() {
    await expect(this.favoriteIcons.first()).toBeVisible({ timeout: LONG_TIMEOUT });
    await this.favoriteIcons.first().click();
  }

  /** Remove the first favourite through its tile's ••• menu, which shows on hover. */
  async removeFirstFavorite() {
    const icon = this.favoriteIcons.first();
    await expect(icon).toBeVisible({ timeout: LONG_TIMEOUT });
    await icon.hover();

    const trigger = this.favoritesRow.getByTestId(TEST_IDS.dashboardFavoriteMenuTrigger).first();
    await expect(trigger).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await trigger.click();

    const remove = this.page.getByTestId(TEST_IDS.dashboardFavoriteRemove);
    await expect(remove).toBeVisible({ timeout: DEFAULT_TIMEOUT });
    await remove.click();
  }

  /**
   * True when the grid layout element is `width` px wide and the first card is one column of it, both within 1 px:
   * (width - 5 * 8 px of margin and padding) / 4 columns.
   */
  async gridLayoutHasWidth(width: number): Promise<boolean> {
    return this.grid.evaluate((el, expected) => {
      const layout = el.querySelector('.react-grid-layout');
      const item = el.querySelector('.react-grid-item');
      if (layout === null || item === null) return false;
      const oneColumn = (expected - 5 * 8) / 4;
      return (
        Math.abs(layout.getBoundingClientRect().width - expected) <= 1 &&
        Math.abs(item.getBoundingClientRect().width - oneColumn) <= 1
      );
    }, width);
  }

  /**
   * Turn the mouse wheel sideways over the grid's top-right corner, clear of the cards, which may be product webviews
   * that take the wheel themselves, and report whether the grid moved.
   */
  async scrollGridSidewaysByWheel(): Promise<boolean> {
    const box = await this.grid.boundingBox();
    if (box === null) return false;
    await this.page.mouse.move(box.x + box.width - 16, box.y + 16);
    await this.page.mouse.wheel(400, 0);
    return this.grid.evaluate(el => el.scrollLeft > 0);
  }

  /**
   * Turn the mouse wheel down over the grid, as a user scrolls, and report whether the grid moved. Setting `scrollTop`
   * from script would not prove it: a box with `overflow: hidden` accepts that too, while it ignores the wheel.
   */
  async scrollGridDownByWheel(): Promise<boolean> {
    await this.grid.hover({ timeout: DEFAULT_TIMEOUT });
    await this.page.mouse.wheel(0, 400);
    return this.grid.evaluate(el => el.scrollTop > 0);
  }

  async expectToolbarInViewport() {
    await expect(this.addWidgetButton).toBeInViewport({ timeout: DEFAULT_TIMEOUT });
  }

  async expectProductWidgetCount(count: number) {
    await expect(this.productWidgets).toHaveCount(count, { timeout: LONG_TIMEOUT });
  }

  /** True when the nth (0-based) product widget starts at or below the bottom of the `aboveIndex`th one. */
  async isProductWidgetBelow(index: number, aboveIndex: number): Promise<boolean> {
    const lower = await this.productWidgets.nth(index).boundingBox();
    const upper = await this.productWidgets.nth(aboveIndex).boundingBox();
    if (!lower || !upper) return false;
    return lower.y >= upper.y + upper.height;
  }

  /** The "Domain not found" body a product widget renders when its executable can't resolve. */
  get productWidgetNotFound() {
    return this.page.getByTestId(TEST_IDS.productWidgetNotFound);
  }

  async expectWidgetNotFound() {
    await expect(this.productWidgetNotFound.first()).toBeVisible({ timeout: LONG_TIMEOUT });
  }
}
