import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { GreekChannel } from '@/lib/api';
import { getInitials, hasLiveStream } from '@/lib/api';
import { logoCandidates } from '@/lib/logos';
import { ChannelLogo } from '@/components/ChannelLogo';
import { useFavorites } from '@/context/FavoritesContext';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

type Props = {
  channel: GreekChannel;
  compact?: boolean;
};

export function ChannelCard({ channel, compact }: Props) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { t, translateCategory } = useLanguage();
  const fav = isFavorite(channel.id);
  const logo = logoCandidates(channel.logo, channel.website, channel.id);
  const live = hasLiveStream(channel);
  const isNavigatingRef = useRef(false);

  const handlePress = () => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    router.push({
      pathname: '/watch/[id]',
      params: { id: channel.id },
    });
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 800);
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        !live && styles.cardOffline,
        pressed && styles.pressed,
      ]}
      onPress={handlePress}
    >
      <View style={styles.liveRow}>
        <View style={[styles.liveBadge, !live && styles.offlineBadge]}>
          {live && <View style={styles.liveDot} />}
          <Text style={[styles.liveText, !live && styles.offlineText]}>
            {live ? t('badge.live') : t('badge.off')}
          </Text>
        </View>
        <Pressable
          hitSlop={10}
          onPress={() => toggleFavorite(channel.id)}
          style={styles.favBtn}
        >
          <Ionicons
            name={fav ? 'heart' : 'heart-outline'}
            size={18}
            color={fav ? colors.live : colors.textMuted}
          />
        </Pressable>
      </View>

      <View style={styles.logoWrap}>
        <ChannelLogo
          src={logo}
          fallbackText={getInitials(channel.name)}
          size={compact ? 56 : 72}
        />
      </View>

      <Text style={styles.name} numberOfLines={2}>
        {channel.name}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {channel.country === 'CY'
          ? t('country.cyprus')
          : channel.city || (channel.categories?.[0] ? translateCategory(channel.categories[0]) : t('country.greece'))}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    minHeight: 168,
  },
  cardCompact: {
    minHeight: 148,
  },
  cardOffline: {
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239,68,68,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  offlineBadge: {
    backgroundColor: 'rgba(139,155,180,0.18)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.live,
  },
  liveText: {
    color: colors.live,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  offlineText: {
    color: colors.textMuted,
  },
  favBtn: {
    padding: 2,
  },
  logoWrap: {
    alignSelf: 'center',
    backgroundColor: colors.logoBg,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
  },
  name: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
});
