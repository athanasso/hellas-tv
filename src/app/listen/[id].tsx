import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, Stack } from 'expo-router';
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
import { getInitials } from '@/lib/api';
import { radioIconCandidates } from '@/lib/logos';
import { colors } from '@/theme/colors';

export default function ListenScreen() {
  const params = useLocalSearchParams<{
    id: string;
    name?: string;
    url?: string;
    favicon?: string;
    homepage?: string;
    country?: string;
  }>();

  const name = typeof params.name === 'string' ? params.name : 'Radio';
  const url = typeof params.url === 'string' ? params.url : '';
  const favicon = typeof params.favicon === 'string' ? params.favicon : '';
  const homepage = typeof params.homepage === 'string' ? params.homepage : '';
  const country = typeof params.country === 'string' ? params.country : '';
  const icons = radioIconCandidates(favicon, homepage);

  const [playing, setPlaying] = useState(true);
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  const player = useVideoPlayer(url || null, (p) => {
    p.loop = true;
    p.play();
  });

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
      <Stack.Screen options={{ title: name }} />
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
            {[country, 'LIVE RADIO'].filter(Boolean).join(' · ')}
          </Text>

          {!url ? (
            <Text style={styles.error}>No stream URL for this station.</Text>
          ) : status === 'error' || loadTimedOut ? (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Text style={styles.error}>
                {error?.message || 'Could not connect to this station.'}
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
                <Text style={styles.playText}>Retry</Text>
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
              <Text style={styles.playText}>{playing ? 'Pause' : 'Play'}</Text>
            </Pressable>
          )}

          {!!homepage && (
            <Pressable
              onPress={() => Linking.openURL(homepage)}
              style={styles.linkBtn}
            >
              <Ionicons name="globe-outline" size={16} color={colors.primary} />
              <Text style={styles.linkText}>Station website</Text>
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
});
