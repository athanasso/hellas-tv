import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { useFavorites } from '@/context/FavoritesContext';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';
import { getInitials } from '@/lib/api';

const RADIO_CACHE_KEY = 'greek-tv:radio-v1';
const RADIO_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

type RadioCachePayload = {
  savedAt: number;
  stations: RadioStation[];
};

async function readRadioCache(): Promise<RadioStation[] | null> {
  try {
    const raw = await AsyncStorage.getItem(RADIO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RadioCachePayload;
    if (!parsed?.stations?.length) return null;
    if (Date.now() - parsed.savedAt > RADIO_CACHE_TTL_MS) return null;
    return parsed.stations;
  } catch {
    return null;
  }
}

async function writeRadioCache(stations: RadioStation[]) {
  try {
    const payload: RadioCachePayload = { savedAt: Date.now(), stations };
    await AsyncStorage.setItem(RADIO_CACHE_KEY, JSON.stringify(payload));
  } catch {}
}

export default function RadioScreen() {
  const { t } = useLanguage();
  const { radioFavoriteIds, isRadioFavorite, toggleRadioFavorite } = useFavorites();
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');

  const load = useCallback(async (force = false) => {
    try {
      if (force) {
        setRefreshing(true);
      } else {
        const cached = await readRadioCache();
        if (cached && cached.length > 0) {
          setStations(cached);
          setLoading(false);
          // Background refresh
          fetchGreekRadioStations()
            .then(async (fresh) => {
              if (fresh && fresh.length > 0) {
                setStations(fresh);
                await writeRadioCache(fresh);
              }
            })
            .catch(() => {});
          return;
        }
        setLoading(true);
      }
      setError(null);
      const data = await fetchGreekRadioStations();
      setStations(data);
      await writeRadioCache(data);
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

  const tags = useMemo(
    () => ['All', 'Favorites', 'Greece', 'Cyprus', ...getRadioTags(stations)],
    [stations],
  );

  const getTagLabel = (item: string) => {
    if (item === 'All') return t('cat.all');
    if (item === 'Favorites') {
      return radioFavoriteIds.length > 0
        ? `${t('radio.favorites')} (${radioFavoriteIds.length})`
        : t('radio.favorites');
    }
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
      if (tag === 'Favorites') return isRadioFavorite(s.id);
      if (tag === 'Greece') return s.countryCode === 'GR';
      if (tag === 'Cyprus') return s.countryCode === 'CY';
      return s.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    });
  }, [stations, query, tag, isRadioFavorite]);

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
            const isFav = item === 'Favorites';
            return (
              <Pressable
                key={item}
                onPress={() => setTag(item)}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                  isFav && active && styles.chipFavActive,
                ]}
              >
                {isFav && (
                  <Ionicons
                    name={active ? 'heart' : 'heart-outline'}
                    size={14}
                    color={active ? colors.white : colors.live}
                    style={{ marginRight: 4 }}
                  />
                )}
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
          tag === 'Favorites' ? (
            <View style={styles.empty}>
              <Ionicons name="heart-outline" size={44} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t('radio.emptyFavTitle')}</Text>
              <Text style={styles.emptyBody}>{t('radio.emptyFavBody')}</Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="radio-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t('radio.emptyTitle')}</Text>
              <Text style={styles.emptyBody}>{t('radio.emptyBody')}</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const fav = isRadioFavorite(item.id);
          return (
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
              <View style={styles.cardActions}>
                <Pressable
                  hitSlop={10}
                  style={styles.cardFavBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    toggleRadioFavorite(item.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={fav ? 'Remove favorite' : 'Add favorite'}
                >
                  <Ionicons
                    name={fav ? 'heart' : 'heart-outline'}
                    size={21}
                    color={fav ? colors.live : colors.textMuted}
                  />
                </Pressable>
                <Ionicons name="play-circle" size={28} color={colors.primary} />
              </View>
            </Pressable>
          );
        }}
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
    flexDirection: 'row',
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
  chipFavActive: {
    backgroundColor: colors.live,
    borderColor: colors.live,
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
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardFavBtn: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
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
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptyBody: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 32,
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
