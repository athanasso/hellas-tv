import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  fetchChannelSchedule,
  formatEpgTime,
  type EpgProgramme,
} from '@/lib/epg';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

type Props = {
  channelId: string;
  channelName?: string;
};

/** Shows real EPG rows only. Renders nothing when no guide data exists. */
export function ChannelSchedule({ channelId, channelName }: Props) {
  const { t } = useLanguage();
  const [items, setItems] = useState<EpgProgramme[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setItems(null);

    const safetyTimer = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 5000);

    fetchChannelSchedule(channelId, channelName)
      .then((programmes) => {
        if (!cancelled) setItems(programmes);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        clearTimeout(safetyTimer);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
    };
  }, [channelId, channelName]);

  if (loading) {
    return (
      <View style={styles.box}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('epg.title')}</Text>
        </View>
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} size="small" />
          <Text style={styles.muted}>{t('epg.loading')}</Text>
        </View>
      </View>
    );
  }

  if (!items || items.length === 0) {
    return null;
  }

  const now = Date.now();

  return (
    <View style={styles.box}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('epg.title')}</Text>
        <Text style={styles.muted}>{t('epg.today')}</Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        nestedScrollEnabled
        showsVerticalScrollIndicator
      >
        {items.map((p, index) => {
          const isLive = p.start.getTime() <= now && p.end.getTime() > now;
          return (
            <View
              key={`${p.start.toISOString()}-${index}`}
              style={[styles.row, isLive && styles.rowLive]}
            >
              <Text style={[styles.time, isLive && styles.timeLive]}>
                {formatEpgTime(p.start)}
              </Text>
              <View style={styles.prog}>
                <Text style={[styles.progTitle, isLive && styles.progLive]} numberOfLines={2}>
                  {isLive ? `● ${p.title}` : p.title}
                </Text>
                {!!p.description && (
                  <Text style={styles.desc} numberOfLines={2}>
                    {p.description}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  scroll: {
    maxHeight: 280,
  },
  scrollContent: {
    paddingRight: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowLive: {
    backgroundColor: 'rgba(239,68,68,0.08)',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderTopWidth: 0,
  },
  time: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    width: 52,
    marginTop: 2,
  },
  timeLive: {
    color: colors.live,
  },
  prog: {
    flex: 1,
    gap: 2,
  },
  progTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  progLive: {
    color: colors.live,
  },
  desc: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
});
