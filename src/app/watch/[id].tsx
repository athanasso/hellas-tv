import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Linking,
} from 'react-native';
import { useChannels } from '@/context/ChannelsContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useLanguage } from '@/context/LanguageContext';
import { LivePlayer } from '@/components/LivePlayer';
import { CastButton } from '@/components/CastControl';
import { ChannelLogo } from '@/components/ChannelLogo';
import { ChannelSchedule } from '@/components/ChannelSchedule';
import { LoadingScreen } from '@/components/LoadingScreen';
import { getInitials, getChannelCategory, hasLiveStream } from '@/lib/api';
import { showAlert } from '@/lib/appAlert';
import { logoCandidates } from '@/lib/logos';
import {
  resolveWebsiteLive,
  getWebsiteFallbackUrl,
  getCastBrowserUrl,
} from '@/lib/websiteLive';
import type { OfficialPlayback } from '@/lib/officialStreams';
import { colors } from '@/theme/colors';

export default function WatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const channelId = decodeURIComponent(id || '');
  const { getChannelById, loading } = useChannels();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { t, translateCategory } = useLanguage();
  const channel = getChannelById(channelId);
  const fav = channel ? isFavorite(channel.id) : false;

  const [isFocused, setIsFocused] = useState(true);
  const [isPiP, setIsPiP] = useState(false);
  const [resolved, setResolved] = useState<OfficialPlayback | null>(null);
  const [resolving, setResolving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    setResolved(null);

    if (!channel) return;
    // Already have a direct HLS URL — no scrape needed
    if (channel.streamUrl) return;

    setResolving(true);
    resolveWebsiteLive(channel)
      .then((playback) => {
        // Prefer scraped/tokenized HLS over a static embed when available
        if (!cancelled) setResolved(playback);
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [channel]);

  if (loading && !channel) {
    return <LoadingScreen label={t('watch.openingStream')} />;
  }

  if (!channel) {
    return (
      <View style={styles.missing}>
        <Ionicons name="alert-circle" size={42} color={colors.danger} />
        <Text style={styles.missingTitle}>{t('watch.notFoundTitle')}</Text>
        <Text style={styles.missingBody}>{t('watch.notFoundBody')}</Text>
      </View>
    );
  }

  const logo = logoCandidates(channel.logo, channel.website, channel.id);
  const playbackUrl =
    channel.streamUrl ||
    (resolved?.kind === 'hls' ? resolved.url : null);
  const embedUrl =
    channel.embedUrl ||
    (resolved?.kind === 'embed' ? resolved.url : null);
  const websiteFallback = playbackUrl
    ? null
    : (getWebsiteFallbackUrl(channel.website, channel.id) || channel.website || null);
  const live =
    hasLiveStream(channel) ||
    Boolean(playbackUrl || embedUrl || websiteFallback);

  const handleEmbedCastPress = () => {
    showAlert(
      channel ? `${channel.name} · Chromecast` : 'Chromecast',
      t('cast.embedHelpBody'),
      [
        { text: 'OK', style: 'cancel' },
        {
          text: t('cast.openBrowser'),
          onPress: () => {
            Linking.openURL(
              getCastBrowserUrl({
                websiteFallback,
                website: channel.website,
                channelId: channel.id,
                embedUrl,
              }),
            ).catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: channel.name,
          headerRight: () => (
            <View style={styles.headerRight}>
              <CastButton
                size={22}
                tintColor={colors.text}
                onPressOverride={!playbackUrl ? handleEmbedCastPress : undefined}
              />
              <Pressable
                onPress={() => toggleFavorite(channel.id)}
                hitSlop={12}
                style={{ marginRight: 4 }}
              >
                <Ionicons
                  name={fav ? 'heart' : 'heart-outline'}
                  size={22}
                  color={fav ? colors.live : colors.text}
                />
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        {resolving && !playbackUrl && !embedUrl && !websiteFallback ? (
          <View style={styles.resolving}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.resolvingText}>
              {t('watch.checkingWebsite')}
            </Text>
          </View>
        ) : (isFocused || isPiP) ? (
          <LivePlayer
            url={playbackUrl}
            embedUrl={embedUrl}
            websiteFallback={websiteFallback}
            title={channel.name}
            channelId={channel.id}
            logo={Array.isArray(logo) ? logo[0] : (typeof logo === 'string' ? logo : undefined)}
            onPictureInPictureChange={setIsPiP}
          />
        ) : null}

        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <View style={styles.logoBox}>
              <ChannelLogo
                src={logo}
                fallbackText={getInitials(channel.name)}
                size={56}
              />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.name}>{channel.name}</Text>
              <View style={styles.badges}>
                <View style={[styles.liveBadge, !live && styles.offlineBadge]}>
                  {live && <View style={styles.liveDot} />}
                  <Text style={[styles.liveText, !live && styles.offlineText]}>
                    {live ? t('badge.live') : t('badge.noStream')}
                  </Text>
                </View>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    {translateCategory(getChannelCategory(channel))}
                  </Text>
                </View>
                {!!channel.city && (
                  <View style={[styles.chip, styles.chipMuted]}>
                    <Text style={styles.chipMutedText}>{channel.city}</Text>
                  </View>
                )}
                <View style={[styles.chip, styles.chipMuted]}>
                  <Text style={styles.chipMutedText}>
                    {channel.country === 'CY' ? t('country.cyprus') : t('country.greece')}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.metaBlock}>
            {!!channel.network && (
              <MetaRow label={t('watch.network')} value={channel.network} />
            )}
            {!!channel.website && (
              <Pressable onPress={() => Linking.openURL(channel.website)}>
                <MetaRow label={t('watch.websiteLabel')} value={safeHost(channel.website)} link />
              </Pressable>
            )}
            <MetaRow
              label={t('watch.status')}
              value={
                embedUrl
                  ? t('watch.statusOfficial')
                  : playbackUrl
                    ? t('watch.statusBroadcasting')
                    : websiteFallback
                      ? t('watch.statusWebFallback')
                      : t('watch.statusUnavailable')
              }
            />
          </View>
        </View>

        <ChannelSchedule channelId={channel.id} channelName={channel.name} />
      </ScrollView>
    </>
  );
}

function MetaRow({
  label,
  value,
  link,
}: {
  label: string;
  value: string;
  link?: boolean;
}) {
  return (
    <View style={styles.metaRow}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, link && styles.metaLink]}>{value}</Text>
    </View>
  );
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  resolving: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  resolvingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 16,
  },
  infoHeader: {
    flexDirection: 'row',
    gap: 14,
  },
  logoBox: {
    backgroundColor: colors.logoBg,
    borderRadius: 12,
    padding: 8,
  },
  infoText: {
    flex: 1,
    justifyContent: 'center',
    gap: 8,
  },
  name: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(239,68,68,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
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
    fontSize: 10,
    fontWeight: '800',
  },
  offlineText: {
    color: colors.textMuted,
  },
  chip: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  chipText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  chipMuted: {
    backgroundColor: colors.surfaceElevated,
  },
  chipMutedText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  metaBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    gap: 12,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaLabel: {
    color: colors.textMuted,
    fontSize: 13,
  },
  metaValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  metaLink: {
    color: colors.primary,
  },
  missing: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  missingTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  missingBody: {
    color: colors.textMuted,
    textAlign: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
