import { useEvent } from 'expo';
import { isPictureInPictureSupported, useVideoPlayer, VideoView } from 'expo-video';
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { CastPlayerOverlay, CastBarButton } from '@/components/CastControl';
import { RecordButton } from '@/components/RecordButton';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/lib/appAlert';
import { getCastBrowserUrl } from '@/lib/websiteLive';
import { colors } from '@/theme/colors';

type Props = {
  /** Direct HLS / DASH stream */
  url?: string | null;
  /** Preferred official embed (e.g. Mega Vindral) */
  embedUrl?: string | null;
  /** Always-available website fallback (channel site /live) */
  websiteFallback?: string | null;
  /** Channel display name */
  title?: string;
  /** iptv-org channel id */
  channelId?: string;
  /** Channel logo URL */
  logo?: string | null;
  /** PiP state change listener */
  onPictureInPictureChange?: (active: boolean) => void;
};

type Mode = 'hls' | 'web';

export function LivePlayer({
  url,
  embedUrl,
  websiteFallback,
  title,
  channelId,
  logo,
  onPictureInPictureChange,
}: Props) {
  const { t } = useLanguage();
  const videoViewRef = useRef<VideoView>(null);
  const pipSupported = useMemo(() => {
    try {
      return isPictureInPictureSupported();
    } catch {
      return false;
    }
  }, []);
  const canHls = Boolean(url);
  // Channels with direct streams use native playback; only offer web if a dedicated embedUrl exists.
  const canWeb = canHls ? Boolean(embedUrl) : Boolean(embedUrl || websiteFallback);

  const initialMode: Mode = canHls ? 'hls' : 'web';
  const [mode, setMode] = useState<Mode>(initialMode);
  const [hlsFailed, setHlsFailed] = useState(false);

  // Reset when channel sources change
  useEffect(() => {
    setMode(canHls ? 'hls' : 'web');
    setHlsFailed(false);
  }, [url, embedUrl, websiteFallback, canHls]);

  // Auto-fallback to website only when a dedicated web embed exists
  useEffect(() => {
    if (hlsFailed && canWeb && mode === 'hls') {
      setMode('web');
    }
  }, [hlsFailed, canWeb, mode]);

  if (!canHls && !canWeb) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="tv-outline" size={40} color={colors.textMuted} />
        <Text style={styles.errorTitle}>{t('player.noLiveStream')}</Text>
        <Text style={styles.errorBody}>{t('player.noStreamBody')}</Text>
      </View>
    );
  }

  const handlePipPress = async () => {
    if (mode !== 'hls') {
      showAlert(t('player.pip'), t('player.pipNotSupported'));
      return;
    }
    try {
      await videoViewRef.current?.startPictureInPicture();
    } catch (e) {
      console.warn('[LivePlayer] startPictureInPicture failed:', e);
      showAlert(t('player.pip'), t('player.pipNotSupported'));
    }
  };

  const handleEmbedCastPress = () => {
    showAlert(
      title ? `${title} · Chromecast` : 'Chromecast',
      t('cast.embedHelpBody'),
      [
        { text: 'OK', style: 'cancel' },
        {
          text: t('cast.openBrowser'),
          onPress: () => {
            Linking.openURL(
              getCastBrowserUrl({ websiteFallback, embedUrl }),
            ).catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      {mode === 'hls' && url ? (
        <HlsPlayer
          ref={videoViewRef}
          url={url}
          onError={() => setHlsFailed(true)}
          title={title}
          logo={logo}
          onPictureInPictureChange={onPictureInPictureChange}
        />
      ) : canWeb ? (
        <WebFallbackPlayer
          url={embedUrl || websiteFallback || null}
          streamUrl={!embedUrl && !websiteFallback ? url : null}
        />
      ) : (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={40} color={colors.danger} />
          <Text style={styles.errorTitle}>{t('player.unavailable')}</Text>
        </View>
      )}

      <View style={styles.controlRow}>
        {canHls && canWeb ? (
          <View style={styles.modeBar}>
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
          </View>
        ) : <View />}

        <View style={styles.actionRow}>
          <RecordButton
            streamUrl={mode === 'hls' ? url : null}
            channelName={title || 'TV Channel'}
            channelId={channelId}
            channelLogo={logo}
            type="tv"
            disabled={mode !== 'hls'}
            disabledReason={t('rec.notSupported')}
            size="compact"
          />
          {pipSupported && (
            <Pressable
              style={[
                styles.pipBtn,
                mode !== 'hls' && styles.pipBtnDisabled,
              ]}
              onPress={handlePipPress}
              hitSlop={6}
              accessibilityLabel={t('player.pip')}
            >
              <MaterialIcons
                name="picture-in-picture-alt"
                size={16}
                color={mode !== 'hls' ? colors.textMuted : colors.text}
              />
              <Text
                style={[
                  styles.pipText,
                  mode !== 'hls' && styles.pipTextDisabled,
                ]}
              >
                {t('player.pip')}
              </Text>
            </Pressable>
          )}
          <CastBarButton
            onPressOverride={!canHls ? handleEmbedCastPress : undefined}
          />
        </View>
      </View>
    </View>
  );
}

const PRE_LOAD_SCRIPT = `
(function() {
  try {
    try {
      var oneYear = new Date(Date.now() + 31536000000).toUTCString();
      document.cookie = "cookieconsent_status=allow; expires=" + oneYear + "; path=/; SameSite=Lax";
      document.cookie = "cookies_accepted=true; expires=" + oneYear + "; path=/";
      document.cookie = "viewed_cookie_policy=yes; expires=" + oneYear + "; path=/";
      document.cookie = "consent=true; expires=" + oneYear + "; path=/";
    } catch(e) {}

    var style = document.createElement('style');
    style.id = 'anti-cookie-css';
    style.innerHTML = \`
      .fc-consent-root, .fc-dialog-container, .fc-dialog-overlay, .fc-dialog,
      #didomi-host, #didomi-notice, .didomi-popup-container, .didomi-popup-backdrop,
      #onetrust-banner-sdk, #onetrust-consent-sdk, .onetrust-pc-dark-filter,
      .qc-cmp2-container, #qc-cmp2-container,
      #CybotCookiebotDialog, #CybotCookiebotDialogBody,
      .cookie-banner, .cookie-notice, .consent-banner, #cookie-law-info-bar,
      app-smart-banner, .smart-banner, .smartbanner, .app-gate, .download-app-banner,
      .mobile-app-prompt, [class*="smartbanner"], [class*="smart-banner"], [id*="smartbanner"] {
        display: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
    \`;
    (document.head || document.documentElement).appendChild(style);

    var consentSelectors = [
      '.fc-cta-consent',
      '.fc-primary-button',
      'button.fc-cta-consent',
      'button.fc-primary-button',
      '#didomi-notice-agree-button',
      '.didomi-continue-without-agreeing',
      '#onetrust-accept-btn-handler',
      '.qc-cmp2-summary-buttons button:first-child',
      '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
      '#CybotCookiebotDialogBodyButtonAccept'
    ];

    function clickConsent() {
      for (var i = 0; i < consentSelectors.length; i++) {
        var btn = document.querySelector(consentSelectors[i]);
        if (btn) {
          try { btn.click(); } catch(e) {}
          break;
        }
      }
    }

    var count = 0;
    var timer = setInterval(function() {
      count++;
      clickConsent();
      if (count > 25) clearInterval(timer);
    }, 100);

    document.addEventListener('DOMContentLoaded', clickConsent);
    window.addEventListener('load', clickConsent);
  } catch(e) {}
})();
true;
`;

const ISOLATE_STREAM_SCRIPT = `
(function() {
  try {
    var p = document.querySelector('video, iframe[src*="vindral"], iframe[src*="player"], .playerContainer, #kPlayerContainer, .channels-live-wrapper, .embed_video, .theplayer, .player-area');
    if (p) {
      try {
        p.scrollIntoView({ behavior: 'instant', block: 'center' });
      } catch(e) {}
    }
    var vid = document.querySelector('video');
    if (vid) {
      vid.autoplay = true;
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      var pr = vid.play();
      if (pr && pr.catch) {
        pr.catch(function() {
          vid.muted = true;
          vid.play().catch(function() {});
        });
      }
    }
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage('VIDEO_READY');
    }
  } catch(e) {}
})();
true;
`;

function WebFallbackPlayer({
  url,
  streamUrl,
}: {
  url?: string | null;
  streamUrl?: string | null;
}) {
  const { t } = useLanguage();
  const webViewRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    return () => {
      try {
        webViewRef.current?.injectJavaScript(
          "try { document.querySelectorAll('video, audio').forEach(function(el){ el.pause(); el.src = ''; }); } catch(e){}"
        );
      } catch {}
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(() => {
      setLoading(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [url, streamUrl]);

  const baseUrl = useMemo(() => {
    if (streamUrl) {
      try {
        const u = new URL(streamUrl);
        return `${u.protocol}//${u.host}`;
      } catch {}
    }
    return 'https://cdn.jsdelivr.net';
  }, [streamUrl]);

  const htmlSource = useMemo(() => {
    if (!streamUrl) return null;
    return {
      baseUrl,
      html: `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body {
      width:100%;
      height:100%;
      background:#000;
      overflow:hidden;
      display:flex;
      align-items:center;
      justify-content:center;
    }
    video {
      width:100%;
      height:100%;
      object-fit:contain;
      background:#000;
    }
  </style>
  <script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script>
</head>
<body>
  <video id="player" controls autoplay playsinline webkit-playsinline></video>
  <script>
    var video = document.getElementById('player');
    var src = ${JSON.stringify(streamUrl)};

    function notifyReady() {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage('VIDEO_READY');
      }
    }

    function playVideo() {
      var p = video.play();
      if (p && p.catch) {
        p.catch(function() {
          video.muted = true;
          video.play().catch(function() {});
        });
      }
      notifyReady();
    }

    function initHls() {
      if (window.Hls && Hls.isSupported()) {
        var hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 30
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, function() {
          playVideo();
        });
        hls.on(Hls.Events.ERROR, function(event, data) {
          if (data.fatal) {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = src;
        playVideo();
      }
    }

    if (window.Hls) {
      initHls();
    } else {
      window.addEventListener('load', initHls);
      setTimeout(initHls, 300);
    }
  </script>
</body>
</html>`,
    };
  }, [streamUrl, baseUrl]);

  if (failed && !streamUrl) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle" size={40} color={colors.danger} />
        <Text style={styles.errorTitle}>{t('player.webUnavailable')}</Text>
        <Text style={styles.errorBody}>{t('player.webUnavailableBody')}</Text>
      </View>
    );
  }

  const isErtflix = Boolean(url && url.includes('ertflix'));
  const customUserAgent = isErtflix
    ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    : 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';

  const webViewSource = htmlSource || (url ? { uri: url } : undefined);

  if (!webViewSource) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle" size={40} color={colors.danger} />
        <Text style={styles.errorTitle}>{t('player.unavailable')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapTall}>
      <WebView
        ref={webViewRef}
        source={webViewSource}
        style={styles.video}
        injectedJavaScriptBeforeContentLoaded={!htmlSource ? PRE_LOAD_SCRIPT : undefined}
        injectedJavaScript={!htmlSource ? ISOLATE_STREAM_SCRIPT : undefined}
        onMessage={(event) => {
          if (event.nativeEvent.data === 'VIDEO_READY') {
            setLoading(false);
          }
        }}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          if (!streamUrl) setFailed(true);
        }}
        onHttpError={(e) => {
          if (url && e.nativeEvent.url === url && e.nativeEvent.statusCode >= 400) {
            setLoading(false);
            setFailed(true);
          }
        }}
        onShouldStartLoadWithRequest={(req) => {
          if (
            req.url.startsWith('http://') ||
            req.url.startsWith('https://') ||
            req.url.startsWith('about:') ||
            req.url.startsWith('blob:') ||
            req.url.startsWith('data:')
          ) {
            return true;
          }
          return false;
        }}
        scalesPageToFit={true}
        userAgent={customUserAgent}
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

const HlsPlayer = forwardRef<
  VideoView,
  {
    url: string;
    onError: () => void;
    title?: string;
    logo?: string | null;
    onPictureInPictureChange?: (active: boolean) => void;
  }
>(function HlsPlayer(
  { url, onError, title, logo, onPictureInPictureChange },
  ref
) {
  const { t } = useLanguage();
  const [isCasting, setIsCasting] = useState(false);
  const isPiPRef = useRef(false);

  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.staysActiveInBackground = false;
    p.play();
  });

  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  // Pause local player when casting to TV, resume when disconnected
  useEffect(() => {
    if (isCasting) {
      try {
        player.pause();
      } catch {}
    } else {
      try {
        player.play();
      } catch {}
    }
  }, [isCasting, player]);

  const lastUrlRef = useRef(url);
  useEffect(() => {
    if (lastUrlRef.current !== url) {
      lastUrlRef.current = url;
      player.replace(url);
      player.play();
    }
  }, [url, player]);

  // Release audio focus and native decoder lock on unmount (unless active in PiP)
  useEffect(() => {
    return () => {
      if (!isPiPRef.current) {
        try {
          player.pause();
        } catch {}
      }
    };
  }, [player]);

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

  const [hasStarted, setHasStarted] = useState(false);
  useEffect(() => {
    if (status === 'readyToPlay') {
      setHasStarted(true);
    }
  }, [status]);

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
        ref={ref}
        style={styles.video}
        player={player}
        fullscreenOptions={{
          enable: true,
          orientation: 'landscape',
          autoExitOnRotate: true,
        }}
        allowsPictureInPicture
        startsPictureInPictureAutomatically
        onPictureInPictureStart={() => {
          isPiPRef.current = true;
          onPictureInPictureChange?.(true);
        }}
        onPictureInPictureStop={() => {
          isPiPRef.current = false;
          onPictureInPictureChange?.(false);
        }}
        contentFit="contain"
        nativeControls
      />
      {!hasStarted && status === 'loading' && !isCasting && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.loadingOverlay]}
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>{t('player.connecting')}</Text>
        </View>
      )}
      <CastPlayerOverlay
        url={url}
        title={title}
        logo={logo}
        onCastActiveChange={setIsCasting}
      />
    </View>
  );
});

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
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  pipBtnDisabled: {
    opacity: 0.45,
  },
  pipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  pipTextDisabled: {
    color: colors.textMuted,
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
    backgroundColor: 'rgba(0,0,0,0.5)',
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
