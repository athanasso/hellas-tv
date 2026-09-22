import { StyleSheet, Text, View, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useChannels } from '@/context/ChannelsContext';
import { ChannelGrid } from '@/components/ChannelGrid';
import { LoadingScreen } from '@/components/LoadingScreen';
import { hasLiveStream } from '@/lib/api';
import { colors } from '@/theme/colors';

export default function LiveTvScreen() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  const { channels, loading, refreshing, error, refresh } = useChannels();
  const initialCategory =
    typeof category === 'string' && category.length > 0 ? category : 'All';
  const liveCount = channels.filter(hasLiveStream).length;
  const grCount = channels.filter((c) => c.country === 'GR').length;
  const cyCount = channels.filter((c) => c.country === 'CY').length;

  if (loading && channels.length === 0) {
    return <LoadingScreen />;
  }

  if (error && channels.length === 0) {
    return (
      <View style={styles.errorRoot}>
        <Ionicons name="cloud-offline" size={48} color={colors.danger} />
        <Text style={styles.errorTitle}>Couldn’t load channels</Text>
        <Text style={styles.errorBody}>{error}</Text>
        <Pressable style={styles.retry} onPress={() => refresh()}>
          <Text style={styles.retryText}>Try again</Text>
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
        <View style={styles.bannerRow}>
          <View>
            <Text style={styles.brand}>Hellas/Cyprus</Text>
            <Text style={styles.subtitle}>
              TV & Radio · {grCount} GR · {cyCount} CY · {liveCount} live
            </Text>
          </View>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.livePillText}>ON AIR</Text>
          </View>
        </View>
      </LinearGradient>

      <ChannelGrid
        key={initialCategory}
        channels={channels}
        initialCategory={initialCategory}
        refreshing={refreshing}
        onRefresh={() => {
          void refresh();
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
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.live,
  },
  livePillText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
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
