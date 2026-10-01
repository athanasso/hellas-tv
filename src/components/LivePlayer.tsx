import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

type Props = {
  /** Direct HLS / DASH stream */
  url?: string | null;
  /** Preferred official embed (e.g. Mega Vindral) */
  embedUrl?: string | null;
  /** Always-available website fallback (channel site /live) */
  websiteFallback?: string | null;
};

type Mode = 'hls' | 'web';

export function LivePlayer({ url, embedUrl, websiteFallback }: Props) {
  const { t } = useLanguage();
  const webUrl = embedUrl || websiteFallback || null;
  const canHls = Boolean(url);
  const canWeb = Boolean(webUrl);

  const initialMode: Mode = canHls ? 'hls' : 'web';
  const [mode, setMode] = useState<Mode>(initialMode);
  const [hlsFailed, setHlsFailed] = useState(false);

  // Reset when channel sources change
  useEffect(() => {
    setMode(canHls ? 'hls' : 'web');
    setHlsFailed(false);
  }, [url, embedUrl, websiteFallback, canHls]);

  // Auto-fallback to website when HLS dies
  useEffect(() => {
    if (hlsFailed && canWeb && mode === 'hls') {
      setMode('web');
    }
  }, [hlsFailed, canWeb, mode]);

  const activeWebUrl = useMemo(() => {
    if (mode !== 'web') return null;
    return webUrl;
  }, [mode, webUrl]);

  if (!canHls && !canWeb) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="tv-outline" size={40} color={colors.textMuted} />
        <Text style={styles.errorTitle}>{t('player.noLiveStream')}</Text>
        <Text style={styles.errorBody}>{t('player.noStreamBody')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {mode === 'hls' && url ? (
        <HlsPlayer url={url} onError={() => setHlsFailed(true)} />
      ) : activeWebUrl ? (
        <WebFallbackPlayer url={activeWebUrl} />
      ) : (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={40} color={colors.danger} />
          <Text style={styles.errorTitle}>{t('player.unavailable')}</Text>
        </View>
      )}

      {(canHls || canWeb) && (
        <View style={styles.modeBar}>
          {canHls && (
            <Pressable
              onPress={() => {
                setHlsFailed(false);
                setMode('hls');
              }}
              style={[styles.modeBtn, mode === 'hls' && styles.modeBtnActive]}
            >
              <Ionicons
                name="play-circle"
                size={14}
                color={mode === 'hls' ? colors.white : colors.textMuted}
              />
              <Text
                style={[styles.modeText, mode === 'hls' && styles.modeTextActive]}
              >
                {t('player.modeStream')}
              </Text>
            </Pressable>
          )}
          {canWeb && (
            <Pressable
              onPress={() => setMode('web')}
              style={[styles.modeBtn, mode === 'web' && styles.modeBtnActive]}
            >
              <Ionicons
                name="globe"
                size={14}
                color={mode === 'web' ? colors.white : colors.textMuted}
              />
              <Text
                style={[styles.modeText, mode === 'web' && styles.modeTextActive]}
              >
                {t('player.modeWeb')}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const ISOLATE_STREAM_SCRIPT = `
(function() {
  try {
    var style = document.createElement('style');
    style.innerHTML = \`
      header, footer, nav,
      .header, .footer, .navbar, .nav, .menu, #menu,
      .sidebar, #sidebar, .cookie, #cookie, .consent, #consent,
      .cmp-container, #qc-cmp2-container, #didomi-host,
      .advertisement, .ads, .ad-banner, .banner,
      .social-share, .comments, .related-posts,
      .site-header, .site-footer {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        height: 0 !important;
        pointer-events: none !important;
      }
      html, body {
        overflow: hidden !important;
        background: #000 !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
      }
    \`;
    document.head.appendChild(style);

    function expandVideo() {
      var vid = document.querySelector('video') ||
                document.querySelector('iframe[src*="vindral"], iframe[src*="player"], iframe[src*="live"], iframe[src*="stream"]') ||
                document.querySelector('.video-js, .playerContainer, #playerContainer, [class*="player"]');
      if (vid) {
        vid.style.cssText = 'position:fixed !important; top:0 !important; left:0 !important; width:100vw !important; height:100vh !important; z-index:2147483647 !important; background:#000 !important; border:none !important; margin:0 !important; padding:0 !important; object-fit:contain !important;';
        if (vid.tagName === 'VIDEO') {
          vid.autoplay = true;
          vid.playsInline = true;
          vid.setAttribute('playsinline', '');
          vid.play().catch(function() {});
        }
      }
    }

    expandVideo();
    setTimeout(expandVideo, 600);
    setTimeout(expandVideo, 1500);
    setTimeout(expandVideo, 3000);
  } catch(e) {}
})();
true;
`;

function WebFallbackPlayer({ url }: { url: string }) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    // Dismiss loading overlay after 3.5s to ensure user can tap controls even if stream keeps connection alive
    const timer = setTimeout(() => {
      setLoading(false);
    }, 3500);
    return () => clearTimeout(timer);
  }, [url]);

  if (failed) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle" size={40} color={colors.danger} />
        <Text style={styles.errorTitle}>{t('player.webUnavailable')}</Text>
        <Text style={styles.errorBody}>{t('player.webUnavailableBody')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapTall}>
      <WebView
        source={{ uri: url }}
        style={styles.video}
        injectedJavaScript={ISOLATE_STREAM_SCRIPT}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        startInLoadingState
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onLoadProgress={({ nativeEvent }) => {
          if (nativeEvent.progress > 0.6) {
            setLoading(false);
          }
        }}
        onError={() => {
          setLoading(false);
          setFailed(true);
        }}
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode >= 400) {
            setLoading(false);
            setFailed(true);
          }
        }}
        onShouldStartLoadWithRequest={(req) => {
          if (
            req.url === url ||
            req.url.startsWith('about:') ||
            req.url.includes('vindral') ||
            req.url.includes('stream') ||
            req.url.includes('player') ||
            req.url.includes('m3u8')
          ) {
            return true;
          }
          return false;
        }}
        userAgent="Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36"
      />
      {loading && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.loadingOverlay]}
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>{t('player.loadingWeb')}</Text>
        </View>
      )}
    </View>
  );
}

function HlsPlayer({
  url,
  onError,
}: {
  url: string;
  onError: () => void;
}) {
  const { t } = useLanguage();
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.play();
  });

  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  const lastUrlRef = useRef(url);
  useEffect(() => {
    if (lastUrlRef.current !== url) {
      lastUrlRef.current = url;
      player.replace(url);
      player.play();
    }
  }, [url, player]);

  useEffect(() => {
    if (status === 'error') onError();
  }, [status, onError]);

  // If stuck loading for 10s, fail over instead of spinning infinitely
  useEffect(() => {
    if (status === 'loading') {
      const timer = setTimeout(() => {
        onError();
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [status, onError]);

  if (status === 'error') {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle" size={40} color={colors.danger} />
        <Text style={styles.errorTitle}>{t('player.streamOffline')}</Text>
        <Text style={styles.errorBody}>
          {error?.message || t('player.webFallback')}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <VideoView
        style={styles.video}
        player={player}
        fullscreenOptions={{
          enable: true,
          orientation: 'landscape',
          autoExitOnRotate: true,
        }}
        allowsPictureInPicture
        contentFit="contain"
        nativeControls
      />
      {status === 'loading' && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.loadingOverlay]}
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>{t('player.connecting')}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 8,
  },
  wrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  wrapTall: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  modeBar: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modeText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modeTextActive: {
    color: colors.white,
  },
  loadingOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    gap: 10,
    pointerEvents: 'none',
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  errorBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 8,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  errorBody: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
