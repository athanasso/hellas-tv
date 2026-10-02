import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '@/theme/colors';

type Props = {
  label?: string;
};

export function LoadingScreen({ label = 'Loading channels…' }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.brandContainer}>
        <View style={styles.logoWrap}>
          <Image
            source={require('../../assets/splash-icon.png')}
            style={styles.logo}
            contentFit="contain"
          />
        </View>
        <Text style={styles.brandTitle}>HELLAS TV</Text>
        <Text style={styles.brandSub}>LIVE TV & RADIO</Text>
      </View>
      <View style={styles.spinnerContainer}>
        <ActivityIndicator size="small" color={colors.accent} />
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 32,
    paddingHorizontal: 24,
  },
  brandContainer: {
    alignItems: 'center',
    gap: 8,
  },
  logoWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#002168',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#1A73E8',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  logo: {
    width: 110,
    height: 110,
  },
  brandTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 2,
  },
  brandSub: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  spinnerContainer: {
    alignItems: 'center',
    gap: 12,
  },
  label: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
});

