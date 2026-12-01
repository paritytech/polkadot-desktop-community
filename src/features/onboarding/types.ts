export type OnboardingConnectionState = 'offline' | 'reaching' | 'restored' | 'accountSetup' | 'pairing';

export type OnboardingStep = 'welcome' | 'modalities' | 'chat' | 'isolation' | 'appearance' | 'signIn';

export type IntroInfoStep = Exclude<OnboardingStep, 'appearance' | 'signIn'>;

export type PairingErrorKind = 'noFreeSlots' | 'generic';

export type PairingCardState =
  | { kind: 'loading' }
  | { kind: 'qr'; deeplink: string }
  | { kind: 'authenticating' }
  | { kind: 'error'; error: PairingErrorKind; reason: string }
  | { kind: 'connection'; state: Exclude<OnboardingConnectionState, 'pairing'> };
