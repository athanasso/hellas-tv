import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '@/theme/colors';

type Props = {
  label?: string;
  splash?: boolean;
};

export function LoadingScreen({
  label = 'Loading…',
  splash = false,
}: Props) {
  if (splash) {
    return (
      <View style={styles.splashRoot}>
        <View style={styles.brandContainer}>
          <Image
            source={require('../../assets/splash.png')}
            style={styles.splashArt}
            contentFit="contain"
          />
        </View>
        <View style={styles.spinnerContainer}>
          <ActivityIndicator size="small" color={colors.accent} />
          {label ? <Text style={styles.splashLabel}>{label}</Text> : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 14,
  },
  label: {
    color: colors.textMuted,
    fontSize: 15,
  },
  splashRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#002168',
    gap: 32,
    paddingHorizontal: 24,
  },
  brandContainer: {
    alignItems: 'center',
    width: '100%',
  },
  splashArt: {
    width: 280,
    height: 360,
  },
  spinnerContainer: {
    alignItems: 'center',
    gap: 12,
  },
  splashLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
});


