import { type ButtonVariant } from '@parity/truapi';

import { LoaderCircleIcon } from '@/shared/icons';
import { cnTw } from '@/shared/utils';
import { BUTTON_LABEL_STYLE, CONTINUOUS_CORNER_SHAPE } from '../constants';

type Props = {
  text: string;
  variant: ButtonVariant;
  enabled: boolean;
  loading: boolean;
  onPress?: VoidFunction;
};

function variantClassName(variant: ButtonVariant, enabled: boolean): string {
  switch (variant) {
    case 'Primary':
      return enabled
        ? cnTw('bg-ds-bg-action-primary text-ds-fg-primary-inverted')
        : cnTw('bg-ds-bg-action-disabled text-ds-fg-disabled');
    case 'Secondary':
      return cnTw('bg-ds-bg-action-tertiary', enabled ? 'text-ds-fg-primary' : 'text-ds-fg-disabled');
    case 'Text':
      return cnTw('bg-transparent', enabled ? 'text-ds-fg-primary' : 'text-ds-fg-disabled');
    default: {
      const unhandled: never = variant;

      return unhandled;
    }
  }
}

// Copied from the iOS host's `NodeButtonView` with `MainButtonStyle`, sized in `em` so it scales with the tree (pt at one em
// of 16 pt): the 44 pt height (2.75em) and the 12 pt continuous corner (`CONTINUOUS_CORNER_RADIUS_SCALE`) are `MainButtonStyle`'s,
// the radius `Radius.radiusExtraMedium` and the side padding `Space.spaceLarge`. The iOS host's `NodeButtonView` keeps the
// enabled colours on a disabled product button, so the renderer draws every disabled variant's label in `fg-disabled` and
// a disabled `Primary` also fills `bg-action-disabled`, the pair the host's own `RoundedButton` disabled style uses
// (host-rust-core `polkadot-app/Common/Style/RoundedButton+Style.swift`), since with no hover on desktop nothing else
// would say the button is off. The label stays in the grid's one cell while loading, hidden under the spinner, so the button keeps its width.
export const RendererButton = ({ text, variant, enabled, loading, onPress }: Props) => (
  <button
    type="button"
    disabled={!enabled || loading}
    aria-label={loading ? text : undefined}
    className={cnTw(
      'grid h-[2.75em] w-full place-content-center place-items-center rounded-[0.9375em] px-[1.5em] active:opacity-50',
      variantClassName(variant, enabled),
    )}
    style={{ cornerShape: CONTINUOUS_CORNER_SHAPE }}
    onClick={onPress}
  >
    <span
      className={cnTw('col-start-1 row-start-1 min-w-0 text-center wrap-break-word', loading && 'opacity-0')}
      style={BUTTON_LABEL_STYLE}
    >
      {text}
    </span>
    {loading && <LoaderCircleIcon className="col-start-1 row-start-1 size-[1.25em] animate-spin" />}
  </button>
);
