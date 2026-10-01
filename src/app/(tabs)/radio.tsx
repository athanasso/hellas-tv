import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  fetchGreekRadioStations,
  getRadioTags,
  type RadioStation,
} from '@/lib/radio';
import { radioIconCandidates } from '@/lib/logos';
import { ChannelLogo } from '@/components/ChannelLogo';
import { LoadingScreen } from '@/components/LoadingScreen';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';
import { getInitials } from '@/lib/api';

export default function RadioScreen() {
  const { t } = useLanguage();
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');

  const load = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await fetchGreekRadioStations();
      setStations(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load radio');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const tags = useMemo(() => ['All', 'Greece', 'Cyprus', ...getRadioTags(stations)], [stations]);

  const getTagLabel = (item: string) => {
    if (item === 'All') return t('cat.all');
    if (item === 'Greece') return t('country.greece');
    if (item === 'Cyprus') return t('country.cyprus');
    return item;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stations.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q));
      if (!matchesSearch) return false;
      if (tag === 'All') return true;
      if (tag === 'Greece') return s.countryCode === 'GR';
      if (tag === 'Cyprus') return s.countryCode === 'CY';
      return s.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    });
  }, [stations, query, tag]);

  if (loading && stations.length === 0) {
    return <LoadingScreen label={t('radio.opening')} />;
  }

  if (error && stations.length === 0) {
    return (
      <View style={styles.errorRoot}>
        <Ionicons name="radio-outline" size={48} color={colors.danger} />
        <Text style={styles.errorTitle}>{t('radio.error')}</Text>
        <Text style={styles.errorBody}>{error}</Text>
        <Pressable style={styles.retry} onPress={() => load(true)}>
          <Text style={styles.retryText}>{t('tv.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.greekBlueDark, colors.background]}
        style={styles.banner}
      >
        <Text style={styles.brand}>{t('radio.brand')}</Text>
        <Text style={styles.subtitle}>
          {t('radio.subtitle', { count: stations.length })}
        </Text>
      </LinearGradient>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('radio.search')}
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
            style={styles.clearBtn}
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
          {tags.map((item) => {
            const active = item === tag;
            return (
              <Pressable
                key={item}
                onPress={() => setTag(item)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {getTagLabel(item)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="radio-outline" size={40} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>{t('radio.emptyTitle')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: '/listen/[id]',
                params: {
                  id: item.id,
                  name: item.name,
                  url: item.url,
                  favicon: radioIconCandidates(item.favicon, item.homepage)[0] || '',
                  homepage: item.homepage || '',
                  country: item.countryCode,
                },
              })
            }
          >
            <View style={styles.logoBox}>
              <ChannelLogo
                src={radioIconCandidates(item.favicon, item.homepage)}
                fallbackText={getInitials(item.name)}
                size={44}
              />
            </View>
            <View style={styles.cardText}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[item.countryCode, item.bitrate ? `${item.bitrate} kbps` : null, item.tags[0]]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <Ionicons name="play-circle" size={28} color={colors.primary} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  banner: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    marginBottom: 4,
  },
  brand: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.72)',
    marginTop: 4,
    fontSize: 13,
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
  clearBtn: {
    padding: 2,
  },
  chipRow: {
    height: 44,
    marginBottom: 8,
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
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  pressed: {
    opacity: 0.88,
  },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: colors.logoBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardText: {
    flex: 1,
    gap: 4,
  },
  name: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 12,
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
  errorRoot: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  errorBody: {
    color: colors.textMuted,
    textAlign: 'center',
  },
  retry: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: {
    color: colors.white,
    fontWeight: '700',
  },
});
