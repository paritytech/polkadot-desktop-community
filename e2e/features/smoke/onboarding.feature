@smoke @allure.label.parentSuite:smoke @allure.label.suite:Onboarding @allure.label.feature:Onboarding
Feature: Onboarding QR Code

  @allure.id:14676
  Scenario: TC-1.1.2 QR code renders on onboarding screen
    Given the app is launched
    Then the QR code is visible on onboarding screen
    And the QR code width is at least 280
    And the QR code height is at least 280

  # Extra coverage for the intro with no case in plan 900, so no @allure.id. Related to TC-1.1.1 (14675), which
  # app-launch.feature already links.
  Scenario: The first launch walks through the intro to sign-in
    Given the app is launched
    Then the onboarding intro is shown
    When the user continues through the intro
    Then the QR code is visible on onboarding screen

  # Extra coverage for the intro's Skip with no case in plan 900, so no @allure.id.
  Scenario: Skip on the intro goes straight to sign-in
    Given the app is launched
    Then the onboarding intro is shown
    When the user skips the intro
    Then the QR code is visible on onboarding screen
