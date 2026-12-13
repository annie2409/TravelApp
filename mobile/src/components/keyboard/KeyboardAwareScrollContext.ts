import { createContext } from 'react';

export type MeasurableNode = {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void
  ) => void;
};

export type FocusedInputMeta = {
  multiline: boolean;
  text: string;
  selectionEnd: number | null;
  contentHeight: number | null;
};

export type KeyboardAwareScrollController = {
  notifyInputFocused: (
    node: MeasurableNode | null,
    meta: FocusedInputMeta
  ) => void;
  notifyInputUpdated: (
    node: MeasurableNode | null,
    meta: FocusedInputMeta
  ) => void;
  notifyInputBlurred: (node: MeasurableNode | null) => void;
};

export const KeyboardAwareScrollContext =
  createContext<KeyboardAwareScrollController | null>(null);

/**
 * True when rendered inside `KeyboardAwareModalSheet`, whose sheet container
 * already lifts above the software keyboard.
 */
export const ModalKeyboardSheetContext = createContext<boolean>(false);
