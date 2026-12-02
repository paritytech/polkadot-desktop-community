@product-sdk @allure.label.parentSuite:authenticated @allure.label.suite:Permissions @allure.label.feature:Permission_Settings
Feature: Permission settings pages

  The Settings → Privacy area exposes two permission views: per-app
  (/settings/privacy/apps/<id>) listing an app's requested permissions and per-
  permission (/settings/privacy/permissions/<id>) listing the apps that use a
  permission. Both answer each row inline with an Ask/Allow/Deny control. Both
  are populated only by apps that have requested a permission, so each scenario
  first drives host-playground to grant a device permission (the auto-approver
  answers the dialog — no @manual-permissions here), then asserts on the
  settings pages.

  @allure.id:14800
  Scenario: TC-6.3.1 View an app's requested permissions
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Permissions" tab
    And the user runs "Device Permission: Notifications"
    And the result contains "Notifications"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Apps"
    And the user opens the "host-playground" app from the apps settings list
    Then the requested permissions list shows "Notifications"

  @allure.id:14801
  Scenario: TC-6.3.2 Change an app's permission status on the app page
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Permissions" tab
    And the user runs "Device Permission: Notifications"
    And the result contains "Notifications"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Apps"
    And the user opens the "host-playground" app from the apps settings list
    And the user sets the "Notifications" permission to "Deny"
    Then the "Notifications" permission is "Deny"

  @allure.id:14802
  Scenario: TC-6.3.3 Reset an app permission to Ask
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Permissions" tab
    And the user runs "Device Permission: Notifications"
    And the result contains "Notifications"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Apps"
    And the user opens the "host-playground" app from the apps settings list
    And the user sets the "Notifications" permission to "Deny"
    And the user sets the "Notifications" permission to "Ask"
    Then the "Notifications" permission is "Ask"

  @allure.id:14805
  Scenario: TC-6.4.1 View permissions list grouped by category
    Given the user is authenticated
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Permissions"
    Then the permissions list shows the "Device & System Access", "On-Chain Actions" and "Access to Services" categories

  @allure.id:14806
  Scenario: TC-6.4.2 Permission detail lists apps using it
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Permissions" tab
    And the user runs "Device Permission: Notifications"
    And the result contains "Notifications"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Permissions"
    And the user opens the "Notifications" permission
    Then the "host-playground" app is listed for the permission

  # @skip: needs a granted alias context, and the alias request cannot reach its
  # dialog on this deployment — see the note in `alias-permissions.feature`.
  @allure.id:14811 @skip
  Scenario: TC-6.5.3 Manage alias contexts from app settings
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Accounts" tab
    And the user runs "Get Product Account Alias"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Apps"
    And the user opens the "host-playground" app from the apps settings list
    And the user opens the alias contexts
    Then the alias contexts list a context

  @allure.id:14807
  Scenario: TC-6.4.3 Change a permission's status per app from the permission page
    Given the user is authenticated
    And the test product "host-playground" is opened
    And the user clicks the "Permissions" tab
    And the user runs "Device Permission: Notifications"
    And the result contains "Notifications"
    And the user is on the dashboard
    When the user opens settings
    And the user opens the settings page "Permissions"
    And the user opens the "Notifications" permission
    And the user sets the "host-playground" app to "Deny"
    Then the "host-playground" app is "Deny"
