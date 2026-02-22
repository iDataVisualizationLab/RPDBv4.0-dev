import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Text,
  Keyboard,
  ActivityIndicator,
} from 'react-native';

interface HighwaySearchBarProps {
  onSearch: (term: string) => void;
  onClear?: () => void;
  isLoading?: boolean;
  placeholder?: string;
}

export default function HighwaySearchBar({
  onSearch,
  onClear,
  isLoading = false,
  placeholder = 'Search highway (e.g., IH35, US290)',
}: HighwaySearchBarProps) {
  const [searchText, setSearchText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleSearch = () => {
    if (searchText.trim()) {
      onSearch(searchText.trim());
      Keyboard.dismiss();
    }
  };

  const handleClear = () => {
    setSearchText('');
    onClear?.();
    inputRef.current?.focus();
  };

  return (
    <View style={[styles.container, isFocused && styles.containerFocused]}>
      {/* Search Icon */}
      <View style={styles.iconContainer}>
        {isLoading ? (
          <ActivityIndicator size="small" color="#6b7280" />
        ) : (
          <Text style={styles.searchIcon}>🔍</Text>
        )}
      </View>

      {/* Input */}
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={searchText}
        onChangeText={setSearchText}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        returnKeyType="search"
        autoCapitalize="characters"
        autoCorrect={false}
        onSubmitEditing={handleSearch}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />

      {/* Clear/Search Buttons */}
      {searchText.length > 0 && (
        <TouchableOpacity onPress={handleClear} style={styles.clearButton}>
          <Text style={styles.clearIcon}>×</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        onPress={handleSearch}
        style={[styles.searchButton, !searchText.trim() && styles.searchButtonDisabled]}
        disabled={!searchText.trim() || isLoading}
      >
        <Text style={styles.searchButtonText}>Go</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 80, // Leave space for legend toggle
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    paddingHorizontal: 8,
    height: 44,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  containerFocused: {
    borderColor: '#2563eb',
  },
  iconContainer: {
    width: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1f2937',
    paddingVertical: 8,
  },
  clearButton: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    marginRight: 6,
  },
  clearIcon: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '600',
  },
  searchButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#2563eb',
    borderRadius: 6,
  },
  searchButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  searchButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
});
