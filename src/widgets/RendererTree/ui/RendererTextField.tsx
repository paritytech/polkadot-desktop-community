import { useId } from 'react';

import { TYPOGRAPHY_STYLE } from '../constants';
import { type ActionHandler, type ParentKind, type RendererTreeNode } from '../types';

import { modifiersToStyle } from './renderNode';

type TextFieldValue = Extract<RendererTreeNode, { tag: 'TextField' }>['value'];

type RendererTextFieldProps = {
  parent: ParentKind;
  modifiers: TextFieldValue['modifiers'];
  props: TextFieldValue['props'];
  onAction: ActionHandler;
};

const textEncoder = new TextEncoder();

// Two hosts, one field: the label above the field follows iOS's `NodeTextFieldView`, the bordered field follows
// Android's `NovaTextField`. Tokens: `Space.spaceTiny` (label gap), `Space.spaceMediumIncreased` (side padding),
// `Radius.radiusExtraMedium`, `Border.borderDefault`.
export const RendererTextField = ({ parent, modifiers, props, onAction }: RendererTextFieldProps) => {
  const inputId = useId();
  const valueChangeAction = props.valueChangeAction;
  return (
    <div className="flex flex-col gap-1" style={modifiersToStyle([{ tag: 'FillWidth', value: true }, ...modifiers], parent)}>
      {props.label && (
        <label htmlFor={inputId} className="text-ds-fg-secondary" style={TYPOGRAPHY_STYLE.BodySmallRegular}>
          {props.label}
        </label>
      )}
      {/* Uncontrolled, as on iOS: a controlled value would revert each keystroke until the
          product's next tree arrives, and a later `text` must not overwrite what was typed. */}
      <input
        id={inputId}
        className="h-11 rounded-xl border border-ds-stroke-primary bg-ds-bg-surface-container px-4 text-ds-fg-primary placeholder:text-ds-fg-tertiary disabled:text-ds-fg-tertiary"
        style={TYPOGRAPHY_STYLE.BodyLargeRegular}
        defaultValue={props.text}
        placeholder={props.placeholder}
        disabled={props.enabled === false}
        onChange={e => {
          if (valueChangeAction) onAction(valueChangeAction, textEncoder.encode(e.target.value));
        }}
      />
    </div>
  );
};
