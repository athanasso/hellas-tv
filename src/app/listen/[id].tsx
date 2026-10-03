import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, Stack, useFocusEffect } from 'expo-router';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChannelLogo } from '@/components/ChannelLogo';
import { RecordButton } from '@/components/RecordButton';
import { getInitials } from '@/lib/api';
import { radioIconCandidates } from '@/lib/logos';
import { useFavorites } from '@/context/FavoritesContext';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

export default function ListenScreen() {
  const { t } = useLanguage();
  const { isRadioFavorite, toggleRadioFavorite } = useFavorites();
  const params = useLocalSearchParams<{
    id: string;
    name?: string;
    url?: string;
    favicon?: string;
    homepage?: string;
    country?: string;
  }>();

  const fav = params.id ? isRadioFavorite(params.id) : false;
  const name = typeof params.name === 'string' ? params.name : 'Radio';
  const url = typeof params.url === 'string' ? params.url : '';
  const favicon = typeof params.favicon === 'string' ? params.favicon : '';
  const homepage = typeof params.homepage === 'string' ? params.homepage : '';
  const countryParam = typeof params.country === 'string' ? params.country : '';
  const country =
    countryParam === 'CY'
      ? t('country.cyprus')
      : countryParam === 'GR'
        ? t('country.greece')
        : countryParam;
  const icons = radioIconCandidates(favicon, homepage);

  const [playing, setPlaying] = useState(true);
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  const player = useVideoPlayer(url || null, (p) => {
    p.loop = true;
    p.staysActiveInBackground = false;
    p.play();
  });

  // Pause playback when leaving screen
  useFocusEffect(
    useCallback(() => {
      return () => {
        try {
          player.pause();
        } catch {}
      };
    }, [player])
  );

  // Stop playback on component unmount
  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {}
    };
  }, [player]);

  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  const lastUrlRef = useRef(url);
  useEffect(() => {
    if (!url) return;
    if (lastUrlRef.current !== url) {
      lastUrlRef.current = url;
      player.replace(url);
      player.play();
      setPlaying(true);
    }
  }, [url, player]);

  useEffect(() => {
    setLoadTimedOut(false);
    if (status === 'loading') {
      const timer = setTimeout(() => setLoadTimedOut(true), 10000);
      return () => clearTimeout(timer);
    }
  }, [status, url]);

  const toggle = () => {
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerRight: () => (
            <Pressable
              onPress={() => {
                if (params.id) toggleRadioFavorite(params.id);
              }}
              hitSlop={12}
              style={{ marginRight: 4 }}
              accessibilityRole="button"
              accessibilityLabel={fav ? 'Remove favorite' : 'Add favorite'}
            >
              <Ionicons
                name={fav ? 'heart' : 'heart-outline'}
                size={22}
                color={fav ? colors.live : colors.text}
              />
            </Pressable>
          ),
        }}
      />
      <View style={styles.root}>
        {/* Keep VideoView mounted for audio decode; visually hidden */}
        {!!url && (
          <VideoView
            style={styles.hiddenVideo}
            player={player}
            nativeControls={false}
            contentFit="contain"
          />
        )}

        <View style={styles.card}>
          <View style={styles.logoBox}>
            <ChannelLogo
              src={icons}
              fallbackText={getInitials(name)}
              size={100}
            />
          </View>

          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>
            {[country, t('radio.liveBadge')].filter(Boolean).join(' · ')}
          </Text>

          {!url ? (
            <Text style={styles.error}>{t('radio.noStream')}</Text>
          ) : status === 'error' || loadTimedOut ? (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Text style={styles.error}>
                {error?.message || t('radio.connectError')}
              </Text>
              <Pressable
                onPress={() => {
                  setLoadTimedOut(false);
                  player.replace(url);
                  player.play();
                  setPlaying(true);
                }}
                style={[styles.playBtn, styles.playBtnActive]}
              >
                <Ionicons name="reload" size={20} color={colors.white} />
                <Text style={styles.playText}>{t('radio.retry')}</Text>
              </Pressable>
            </View>
          ) : status === 'loading' ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
          ) : (
            <Pressable
              onPress={toggle}
              style={[styles.playBtn, playing && styles.playBtnActive]}
            >
              <Ionicons
                name={playing ? 'pause' : 'play'}
                size={28}
                color={colors.white}
              />
              <Text style={styles.playText}>
                {playing ? t('radio.pause') : t('radio.play')}
              </Text>
            </Pressable>
          )}

          {!!url && (
            <View style={styles.recordBox}>
              <RecordButton
                streamUrl={url}
                channelName={name}
                channelLogo={favicon}
                type="radio"
              />
            </View>
          )}

          {!!homepage && (
            <Pressable
              onPress={() => Linking.openURL(homepage)}
              style={styles.linkBtn}
            >
              <Ionicons name="globe-outline" size={16} color={colors.primary} />
              <Text style={styles.linkText}>{t('radio.visitSite')}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    justifyContent: 'center',
  },
  hiddenVideo: {
    width: 1,
    height: 1,
    opacity: 0,
    position: 'absolute',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 120,
    height: 120,
    borderRadius: 24,
    backgroundColor: colors.logoBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  name: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  playBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.greekBlueDark,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
  },
  playBtnActive: {
    backgroundColor: colors.primary,
  },
  playText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
  },
  linkBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  error: {
    color: colors.danger,
    textAlign: 'center',
    marginTop: 12,
  },
  recordBox: {
    marginTop: 16,
    alignItems: 'center',
  },
});
