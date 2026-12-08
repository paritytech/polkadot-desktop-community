export { HOST_AUTH_PRODUCT_ID } from './core-auth/constants';
export type { ResolvedTheme, Theme, ThemeName, ThemePreference } from './theme/types';
export { THEME_NAMES } from './theme/constants';
export { themeService } from './theme/service';
export { saveThemeName, saveThemePreference, themeResource } from './theme/resource';
export { themeUseCase } from './$usecase/theme';
export {
  useSetThemeName,
  useSetThemePreference,
  useTheme,
  useThemeName,
  useThemePreference,
  useThemeVariant,
} from './theme/hooks';
export { useCompleteIntro, useIntroCompleted, useResetIntro } from './intro/hooks';
export { introCompletedResource } from './intro/resource';
export { commandsService } from './commands/service';
export { useSubmitError } from './statement-store/hooks';
export type { Command } from './commands/types';
export { failActivePeopleChain, lazyClient, setActivePeopleChain, statementStoreAdapter } from './statement-store/service';
export { type Environment, type EnvironmentId } from './environment/types';
export { SETTINGS_STORAGE_KEY } from './environment/constants';
export { environmentService } from './environment/service';
export { environmentUseCase } from './$usecase/environment';
export { useActiveEnvironment, useEnvironment } from './$usecase/environment.hooks';

export { web3SummitGateService } from './web3summit-gate/service';
export { type Web3SummitGateMode, web3SummitGateModeSchema } from './web3summit-gate/schemas';
export { onUserLoggedOutSideEffect, sessionUseCase } from './$usecase/session';
export { turnUseCase } from './$usecase/turn';
export { turnService } from './turn/service';
export type { TurnCredentials } from './turn/schemas';

export type {
  DashboardCard,
  DashboardCardLayoutRules,
  DashboardCardPayload,
  MainDashboard,
  WidgetSizeHints,
  WidgetSizeIconVariant,
  WidgetSizeKey,
  WidgetSizeSupport,
} from './dashboard-layout/types';
export {
  DEFAULT_DASHBOARD_WIDGET_PRODUCT_LABEL,
  DEFAULT_RESIZE_HANDLES,
  MAX_WIDGET_HEIGHT,
  WIDGET_VARIANT_GRID_SIZE,
} from './dashboard-layout/constants';
export { dashboardLayoutService } from './dashboard-layout/service';
export { useDashboardCards, useDashboardProductIds, useFavoriteProductIds } from './dashboard-layout/hooks';

export { cardsUseCase } from './$usecase/cards';
export { favoritesUseCase } from './$usecase/favorites';
export { useAddCard, useArrangeCards, useCleanUpCards, useRemoveCard, useResizeCard } from './$usecase/cards.hooks';
export { useAddToFavorites, useRemoveFromFavorites } from './$usecase/favorites.hooks';
export { mainDashboardResource } from './dashboard-layout/resource';
export { environmentResource } from './environment/resource';
