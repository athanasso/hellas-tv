import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ActiveGreekChannel, GreekChannel } from '@/lib/api';
import { getChannelCategories, getChannelCategory } from '@/lib/api';
import { isNationalChannel } from '@/lib/nationals';
import { ChannelCard } from '@/components/ChannelCard';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

type Props = {
  channels: GreekChannel[] | ActiveGreekChannel[];
  refreshing?: boolean;
  onRefresh?: () => void;
  initialCategory?: string;
  emptyMessage?: string;
};

const SPECIAL = ['All', 'National', 'Regional', 'Cyprus', 'International'] as const;

export function ChannelGrid({
  channels,
  refreshing,
  onRefresh,
  initialCategory = 'All',
  emptyMessage,
}: Props) {
  const { t, translateCategory } = useLanguage();
  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const categories = useMemo(() => {
    const cats = getChannelCategories(channels);
    return [...SPECIAL, ...cats.filter((c) => !(SPECIAL as readonly string[]).includes(c))];
  }, [channels]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((channel) => {
      const matchesSearch =
        !q ||
        channel.name.toLowerCase().includes(q) ||
        channel.alt_names?.some((alt) => alt.toLowerCase().includes(q));
      if (!matchesSearch) return false;

      if (category === 'All') return true;
      if (category === 'National') return isNationalChannel(channel.id);
      if (category === 'Regional') return channel.country === 'GR' && !isNationalChannel(channel.id);
      if (category === 'Cyprus') return channel.country === 'CY';
      if (category === 'International') return channel.country !== 'GR' && channel.country !== 'CY';
      return getChannelCategory(channel) === category;
    });
  }, [channels, query, category]);

  return (
    <View style={styles.root}>
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('tv.search')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <Pressable
            hitSlop={10}
            onPress={() => setQuery('')}
            style={styles.searchClearBtn}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.chipRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {categories.map((item) => {
            const active = item === category;
            return (
              <Pressable
                key={item}
                onPress={() => setCategory(item)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {translateCategory(item)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        key={`grid-${numColumns}`}
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="tv-outline" size={40} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>{emptyMessage || t('tv.empty')}</Text>
            {(query || category !== 'All') && (
              <Pressable
                onPress={() => {
                  setQuery('');
                  setCategory('All');
                }}
                style={styles.clearBtn}
              >
                <Text style={styles.clearText}>{t('common.clearFilters')}</Text>
              </Pressable>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <ChannelCard channel={item} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    padding: 0,
  },
  searchClearBtn: {
    padding: 2,
  },
  chipRow: {
    height: 44,
    marginBottom: 12,
  },
  chips: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  chip: {
    height: 36,
    paddingHorizontal: 16,
    marginRight: 8,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.white,
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
  row: {
    gap: 10,
    marginBottom: 10,
  },
  cell: {
    flex: 1,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 10,
  },
  emptyTitle: {
    color: colors.textMuted,
    fontSize: 16,
  },
  clearBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
  },
  clearText: {
    color: colors.primary,
    fontWeight: '700',
  },
});
