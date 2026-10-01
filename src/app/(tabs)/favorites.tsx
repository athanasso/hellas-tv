import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useChannels } from '@/context/ChannelsContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useLanguage } from '@/context/LanguageContext';
import { ChannelGrid } from '@/components/ChannelGrid';
import { LoadingScreen } from '@/components/LoadingScreen';
import { colors } from '@/theme/colors';

export default function FavoritesScreen() {
  const { channels, loading } = useChannels();
  const { favoriteIds, ready } = useFavorites();
  const { t } = useLanguage();

  if (loading || !ready) {
    return <LoadingScreen label={t('fav.loading')} />;
  }

  const favorites = channels.filter((c) => favoriteIds.includes(c.id));

  if (favorites.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={48} color={colors.textMuted} />
        <Text style={styles.title}>{t('fav.emptyTitle')}</Text>
        <Text style={styles.body}>{t('fav.emptyBody')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ChannelGrid
        channels={favorites}
        emptyMessage={t('fav.emptyFilter')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 8,
  },
  empty: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
