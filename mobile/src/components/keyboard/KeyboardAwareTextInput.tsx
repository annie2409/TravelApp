import {
  forwardRef,
  useContext,
  useImperativeHandle,
  useRef,
  type ComponentRef,
} from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import {
  KeyboardAwareScrollContext,
  type MeasurableNode,
} from '@/components/keyboard/KeyboardAwareScrollContext';

type TextInputRef = ComponentRef<typeof TextInput>;

/**
 * Drop-in `TextInput` wrapper that reports focus, text updates, cursor
 * selection changes, and multiline content growth to the enclosing
 * `KeyboardAwareScrollView`.
 */
export const KeyboardAwareTextInput = forwardRef<TextInputRef, TextInputProps>(
  function KeyboardAwareTextInput(
    {
      value,
      defaultValue,
      multiline,
      onFocus,
      onBlur,
      onChangeText,
      onSelectionChange,
      onContentSizeChange,
      ...rest
    },
    forwardedRef
  ) {
    const scrollController = useContext(KeyboardAwareScrollContext);
    const inputRef = useRef<TextInputRef>(null);
    useImperativeHandle(forwardedRef, () => inputRef.current as TextInputRef);

    const latestTextRef = useRef<string>(
      typeof value === 'string'
        ? value
        : typeof defaultValue === 'string'
          ? defaultValue
          : ''
    );
    if (typeof value === 'string') {
      latestTextRef.current = value;
    }

    const selectionEndRef = useRef<number | null>(null);
    const contentHeightRef = useRef<number | null>(null);

    const getMeasurable = (): MeasurableNode | null =>
      inputRef.current as unknown as MeasurableNode | null;

    const currentMeta = () => ({
      multiline: Boolean(multiline),
      text: latestTextRef.current,
      selectionEnd: selectionEndRef.current,
      contentHeight: contentHeightRef.current,
    });

    return (
      <TextInput
        ref={inputRef}
        value={value}
        defaultValue={defaultValue}
        multiline={multiline}
        onFocus={(event) => {
          scrollController?.notifyInputFocused(getMeasurable(), currentMeta());
          onFocus?.(event);
        }}
        onBlur={(event) => {
          scrollController?.notifyInputBlurred(getMeasurable());
          onBlur?.(event);
        }}
        onChangeText={(nextText) => {
          const prevLen = latestTextRef.current.length;
          latestTextRef.current = nextText;
          if (
            selectionEndRef.current == null ||
            selectionEndRef.current >= prevLen - 1
          ) {
            selectionEndRef.current = nextText.length;
          }
          scrollController?.notifyInputUpdated(getMeasurable(), currentMeta());
          onChangeText?.(nextText);
        }}
        onSelectionChange={(event) => {
          selectionEndRef.current = event.nativeEvent.selection.end;
          scrollController?.notifyInputUpdated(getMeasurable(), currentMeta());
          onSelectionChange?.(event);
        }}
        onContentSizeChange={(event) => {
          contentHeightRef.current = event.nativeEvent.contentSize.height;
          scrollController?.notifyInputUpdated(getMeasurable(), currentMeta());
          onContentSizeChange?.(event);
        }}
        {...rest}
      />
    );
  }
);
