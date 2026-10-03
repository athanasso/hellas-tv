import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '@/context/LanguageContext';
import {
  GoogleCast,
  RNGCastButton,
  useCastDevice,
  useCastSession,
  useRemoteMediaClient,
  useMediaStatus,
  MediaPlayerState,
  MediaPlayerIdleReason,
} from '@/lib/cast';
import { ChannelLogo } from '@/components/ChannelLogo';
import { showAlert } from '@/lib/appAlert';
import { colors } from '@/theme/colors';

type CastButtonProps = {
  style?: ViewStyle;
  tintColor?: string;
  size?: number;
  disabled?: boolean;
  disabledReason?: string;
  onPressOverride?: () => void;
};

/** Compact Cast button for navigation headers */
export function CastButton({
  style,
  tintColor = colors.white,
  size = 24,
  disabled = false,
  disabledReason,
  onPressOverride,
}: CastButtonProps) {
  const session = useCastSession();
  const isCasting = Boolean(session);
  // Guided embed fallback: look available, but skip native Cast (no HLS to load)
  const guided = Boolean(onPressOverride);
  const lookDisabled = disabled && !guided;
  const showNative = !disabled && !guided;

  const handlePress = async () => {
    if (onPressOverride) {
      onPressOverride();
      return;
    }
    if (disabled) {
      showAlert(
        'Chromecast',
        disabledReason ||
          'Chromecast is only supported on channels with direct live streams. This channel uses an embedded web player.',
      );
      return;
    }
    try {
      const shown = await GoogleCast.showCastDialog();
      if (!shown && !isCasting) {
        showAlert(
          'Chromecast',
          'Searching for Cast devices... Ensure your Smart TV / Chromecast is powered on and connected to the same Wi-Fi network.',
        );
      }
    } catch (e) {
      console.warn('showCastDialog failed:', e);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={10}
      style={[
        styles.castBtnWrap,
        { width: size + 6, height: size + 6 },
        lookDisabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Ionicons
        name={isCasting && !lookDisabled ? 'tv' : 'tv-outline'}
        size={size}
        color={lookDisabled ? colors.textMuted : isCasting ? colors.primary : tintColor}
      />
      {/* Underlying native Cast Button for native framework registration & iOS permission prompt */}
      {showNative && (
        <RNGCastButton
          style={[StyleSheet.absoluteFill, { opacity: 0.01 }]}
          tintColor={tintColor}
        />
      )}
      {isCasting && !lookDisabled && <View style={styles.activeDot} />}
    </Pressable>
  );
}

type CastBarButtonProps = {
  style?: ViewStyle;
  disabled?: boolean;
  disabledReason?: string;
  onPressOverride?: () => void;
};

/** Prominent pill button for player controls bar */
export function CastBarButton({
  style,
  disabled = false,
  disabledReason,
  onPressOverride,
}: CastBarButtonProps) {
  const { t } = useLanguage();
  const session = useCastSession();
  const device = useCastDevice();
  const isCasting = Boolean(session);
  // Guided embed fallback: look available, but skip native Cast (no HLS to load)
  const guided = Boolean(onPressOverride);
  const lookDisabled = disabled && !guided;
  const showNative = !disabled && !guided;

  const handlePress = async () => {
    if (onPressOverride) {
      onPressOverride();
      return;
    }
    if (disabled) {
      showAlert('Chromecast', disabledReason || t('cast.notSupported'));
      return;
    }
    try {
      await GoogleCast.showCastDialog();
    } catch (e) {
      console.warn('showCastDialog failed:', e);
    }
  };

  const deviceName = device?.friendlyName || t('cast.connected');

  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.castBarBtn,
        isCasting && !lookDisabled && styles.castBarBtnActive,
        lookDisabled && { opacity: 0.45, borderColor: colors.border },
        style,
      ]}
    >
      <Ionicons
        name={isCasting && !lookDisabled ? 'tv' : 'tv-outline'}
        size={14}
        color={lookDisabled ? colors.textMuted : isCasting ? colors.white : colors.primary}
      />
      <Text
        style={[
          styles.castBarText,
          isCasting && !lookDisabled && styles.castBarTextActive,
          lookDisabled && { color: colors.textMuted },
        ]}
        numberOfLines={1}
      >
        {isCasting && !lookDisabled ? deviceName : 'Chromecast'}
      </Text>
      {showNative && (
        <RNGCastButton
          style={[StyleSheet.absoluteFill, { opacity: 0.01 }]}
          tintColor={colors.primary}
        />
      )}
    </Pressable>
  );
}

type CastOverlayProps = {
  url: string;
  title?: string;
  logo?: string | null;
  onCastActiveChange?: (active: boolean) => void;
};

export function CastPlayerOverlay({
  url,
  title,
  logo,
  onCastActiveChange,
}: CastOverlayProps) {
  const { t } = useLanguage();
  const session = useCastSession();
  const device = useCastDevice();
  const client = useRemoteMediaClient();
  const mediaStatus = useMediaStatus();

  const isCasting = Boolean(session && client);
  const loadedUrlRef = useRef<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Notify parent component whether cast session is active (to pause local video)
  useEffect(() => {
    onCastActiveChange?.(isCasting);
  }, [isCasting, onCastActiveChange]);

  const loadStream = useCallback(async () => {
    if (!client || !url) return;
    setLoadError(null);
    setIsLoading(true);

    const validLogoUrl =
      typeof logo === 'string' &&
      (logo.startsWith('http://') || logo.startsWith('https://'))
        ? logo
        : undefined;

    // Attempt 1: Standard HLS with title & logo
    try {
      await client.loadMedia({
        autoplay: true,
        mediaInfo: {
          contentId: url,
          contentUrl: url,
          contentType: 'application/x-mpegURL',
          metadata: {
            type: 'generic',
            title: title || 'Live TV',
            images: validLogoUrl ? [{ url: validLogoUrl }] : undefined,
          },
        },
      });
      setTimeout(() => {
        client.play().catch(() => {});
      }, 600);
      return;
    } catch (err: any) {
      console.warn('Cast loadMedia attempt 1 failed:', err);
    }

    // Attempt 2: Minimal HLS without metadata (workaround for Cast SDK status 2100)
    try {
      await client.loadMedia({
        autoplay: true,
        mediaInfo: {
          contentId: url,
          contentUrl: url,
          contentType: 'application/x-mpegURL',
        },
      });
      setTimeout(() => {
        client.play().catch(() => {});
      }, 600);
      return;
    } catch (err: any) {
      console.warn('Cast loadMedia attempt 2 failed:', err);
    }

    // Attempt 3: Fallback MIME type application/vnd.apple.mpegurl
    try {
      await client.loadMedia({
        autoplay: true,
        mediaInfo: {
          contentId: url,
          contentUrl: url,
          contentType: 'application/vnd.apple.mpegurl',
        },
      });
      setTimeout(() => {
        client.play().catch(() => {});
      }, 600);
    } catch (err: any) {
      console.warn('Cast loadMedia attempt 3 failed:', err);
      setLoadError(err?.message || 'Failed to load stream on TV');
    } finally {
      setIsLoading(false);
    }
  }, [client, url, title, logo]);

  // When session connects or URL changes while casting, load media to Chromecast
  useEffect(() => {
    if (!isCasting || !client || !url) return;

    if (loadedUrlRef.current === url) return;
    loadedUrlRef.current = url;

    loadStream();
  }, [isCasting, client, url, loadStream]);

  // Reset loaded URL ref if disconnected
  useEffect(() => {
    if (!isCasting) {
      loadedUrlRef.current = null;
      setLoadError(null);
    }
  }, [isCasting]);

  if (!isCasting) return null;

  const isPlaying = mediaStatus?.playerState === MediaPlayerState.PLAYING;
  const isBuffering =
    isLoading ||
    mediaStatus?.playerState === MediaPlayerState.BUFFERING ||
    mediaStatus?.playerState === MediaPlayerState.LOADING;
  const isError = Boolean(
    loadError || mediaStatus?.idleReason === MediaPlayerIdleReason.ERROR,
  );

  const togglePlayback = () => {
    if (!client) return;
    if (isPlaying) {
      client.pause();
    } else {
      client.play();
    }
  };

  const stopCasting = () => {
    try {
      GoogleCast.getSessionManager().endCurrentSession(true);
    } catch (e) {
      console.warn('Stop casting failed:', e);
    }
  };

  const deviceName = device?.friendlyName || t('cast.connected');

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <Ionicons name="tv-outline" size={14} color={colors.primary} />
          <Text style={styles.badgeText}>Chromecast</Text>
        </View>
        <Text style={styles.statusIndicator}>
          {isError
            ? 'Error'
            : isBuffering
              ? 'Loading…'
              : isPlaying
                ? 'Playing on TV'
                : 'Paused'}
        </Text>
      </View>

      <View style={styles.centerBox}>
        {logo ? (
          <View style={styles.logoWrap}>
            <ChannelLogo src={logo} fallbackText={title?.slice(0, 2) || 'TV'} size={60} />
          </View>
        ) : null}
        <Text style={styles.channelTitle} numberOfLines={1}>
          {title || 'Live TV'}
        </Text>
        <Text style={styles.deviceLabel}>
          {t('cast.castingTo')}{' '}
          <Text style={styles.deviceName}>{deviceName}</Text>
        </Text>

        {isError && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.errorText}>
              {loadError || 'Stream rejected by TV receiver.'}
            </Text>
            <Pressable onPress={loadStream} style={styles.retryBtn} hitSlop={6}>
              <Ionicons name="refresh" size={12} color={colors.white} />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.controlsRow}>
        <Pressable
          onPress={togglePlayback}
          disabled={isBuffering}
          style={({ pressed }) => [
            styles.playBtn,
            pressed && styles.btnPressed,
          ]}
          hitSlop={8}
        >
          {isBuffering ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={22}
              color={colors.white}
            />
          )}
        </Pressable>

        <Pressable
          onPress={stopCasting}
          style={({ pressed }) => [
            styles.stopBtn,
            pressed && styles.btnPressed,
          ]}
          hitSlop={8}
        >
          <Ionicons name="stop-circle-outline" size={18} color={colors.danger} />
          <Text style={styles.stopText}>{t('cast.disconnect')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  castBtnWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.live,
  },
  castBarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(30, 90, 255, 0.3)',
    position: 'relative',
    overflow: 'hidden',
  },
  castBarBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  castBarText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  castBarTextActive: {
    color: colors.white,
  },
  overlay: {
    backgroundColor: 'rgba(7, 13, 26, 0.94)',
    justifyContent: 'space-between',
    padding: 16,
    zIndex: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusIndicator: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(30, 90, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(30, 90, 255, 0.3)',
  },
  badgeText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoWrap: {
    marginBottom: 4,
  },
  channelTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  deviceLabel: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  deviceName: {
    color: colors.white,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 6,
  },
  retryText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  stopText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '700',
  },
  btnPressed: {
    opacity: 0.75,
  },
});
