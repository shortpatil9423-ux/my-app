import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { searchProperties, getProperties } from '@/lib/storage';
import { PropertyCard } from '@/components/PropertyCard';
import M from '@/constants/marathi';
import type { Property } from '@/types';

export default function SearchScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  // Spec §12 Employee: can Collect Tax. §14 Citizen: view-only, cannot collect
  const canCollect = user?.role === 'employee' || user?.role === 'gramsevak';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Property[]>([]);
  const [allProps, setAllProps] = useState<Property[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadAll = useCallback(async () => {
    const props = await getProperties();
    setAllProps(props);
    setResults(props);
  }, []);

  React.useEffect(() => { loadAll(); }, [loadAll]);

  const handleSearch = async (text: string) => {
    setQuery(text);
    if (text.trim().length === 0) {
      setResults(allProps);
      setSearched(false);
      return;
    }
    if (text.trim().length < 2) return;
    setLoading(true);
    const found = await searchProperties(text.trim());
    setResults(found);
    setSearched(true);
    setLoading(false);
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: '#F57C00', paddingTop: topPad + 8 }]}>
        <Text style={styles.headerTitle}>{M.searchProperty}</Text>
        <View style={[styles.searchBox, { backgroundColor: '#fff' }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            value={query}
            onChangeText={handleSearch}
            placeholder={M.searchHint}
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          ListHeaderComponent={
            <Text style={[styles.resultCount, { color: colors.mutedForeground }]}>
              {results.length} मालमत्ता सापडल्या
            </Text>
          }
          renderItem={({ item }) => (
            <PropertyCard
              property={item}
              onPress={() => router.push({ pathname: '/property-details', params: { id: item.id } })}
              onCollect={canCollect ? () => router.push({ pathname: '/property-details', params: { id: item.id } }) : undefined}
              showCollect={canCollect}
            />
          )}
          ListEmptyComponent={
            <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="home-search-outline" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{M.noPropertyFound}</Text>
              <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>{M.searchHint}</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  resultCount: { fontSize: 12, fontWeight: '600', marginBottom: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { borderRadius: 12, borderWidth: 1, padding: 40, alignItems: 'center', gap: 10, marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },
});
