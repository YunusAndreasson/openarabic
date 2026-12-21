import type { TextInputProps } from 'react-native';

import { ThemedInput } from '@/components/primitives/ThemedInput';
import { STRINGS } from '@/constants/strings';

interface SearchInputProps extends Pick<TextInputProps, 'testID'> {
  /** Also the field's spoken name. */
  placeholder: string;
  value: string;
  onChangeText: (query: string) => void;
}

/**
 * An in-page search field: a magnifier, no autocorrect, and a clear button
 * exactly while there is something to clear. Screens with a native header use
 * `HeaderSearchBar` instead.
 */
export function SearchInput({ placeholder, value, onChangeText, testID }: SearchInputProps) {
  return (
    <ThemedInput
      accessibilityLabel={placeholder}
      icon="search"
      placeholder={placeholder}
      returnKeyType="search"
      testID={testID}
      value={value}
      onChangeText={onChangeText}
      onRightIconPress={() => onChangeText('')}
      {...(value
        ? {
            rightIcon: 'close-circle' as const,
            rightIconAccessibilityLabel: STRINGS.CLEAR_SEARCH,
          }
        : { rightIcon: undefined, rightIconAccessibilityLabel: undefined })}
    />
  );
}

SearchInput.displayName = 'SearchInput';
