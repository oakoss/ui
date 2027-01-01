import { useEffectEvent, useLayoutEffect, useState } from 'react';

type ComboboxState = {
  inputValue: string;
  isFocused: boolean;
  selectedItems: readonly { textValue: string }[];
  selectionManager: {
    selectedKeys: ReadonlySet<unknown>;
    selectionMode: string;
  };
  setInputValue: (text: string) => void;
};

type Settled = { key: unknown; text: string };

// Takes back what was typed as a Combobox is disabled or read-only, and touches
// nothing else. React Aria's own ways can save it, or call onChange with no
// change.
export function useRestoreText(
  state: ComboboxState | null,
  { isCustom, isLocked }: { isCustom: boolean; isLocked: boolean },
) {
  // The text as it last stood for the choice: the option's own while it's
  // loaded, which a search can undo, else the text no one is typing in.
  const [settled, setSettled] = useState(() => readSettled(state));
  const next = readSettled(state);
  if (next && (next.key !== settled?.key || next.text !== settled?.text)) {
    setSettled(next);
  }
  const restore = useEffectEvent(() => {
    if (state?.isFocused !== true) return;
    const text = textFor(state, settled, isCustom);
    if (text !== state.inputValue) state.setInputValue(text);
  });
  useLayoutEffect(() => {
    if (isLocked) restore();
  }, [isLocked]);
}

// Several choices aren't shown in the text.
function chosenKey({ selectionManager }: ComboboxState) {
  const { selectedKeys, selectionMode } = selectionManager;
  return selectionMode === 'single' ? [...selectedKeys][0] : undefined;
}

function readSettled(state: ComboboxState | null): null | Settled {
  if (!state) return null;
  const key = chosenKey(state);
  const option = key === undefined ? undefined : state.selectedItems[0];
  if (option) return { key, text: option.textValue };
  return state.isFocused ? null : { key, text: state.inputValue };
}

function textFor(
  state: ComboboxState,
  settled: null | Settled,
  isCustom: boolean,
) {
  const key = chosenKey(state);
  if (key === undefined) {
    if (isCustom) return state.inputValue;
    return settled?.key === undefined ? (settled?.text ?? '') : '';
  }
  // React Aria clears the choice with the text, so a choice whose text isn't
  // known keeps what's there.
  const text = settled?.key === key ? settled.text : '';
  return text === '' ? state.inputValue : text;
}
