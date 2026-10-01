import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '@/theme/colors';

type Props = {
  /** Primary URL or ordered candidates (retries on error) */
  src: string | string[];
  fallbackText: string;
  size?: number;
};

export function ChannelLogo({ src, fallbackText, size = 72 }: Props) {
  const key = Array.isArray(src) ? src.filter(Boolean).join('|') : src || '';
  const candidates = useMemo(
    () => (key ? key.split('|') : []),
    [key],
  );
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [key]);

  const current = candidates[index];

  if (!current) {
    return (
      <View style={[styles.fallback, { width: size, height: size, borderRadius: size * 0.18 }]}>
        <Text style={[styles.fallbackText, { fontSize: size * 0.32 }]}>{fallbackText}</Text>
      </View>
    );
  }

  const source = useMemo(() => {
    if (!current) return undefined;
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 12; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
    };
    if (current.includes('imgur.com')) {
      headers.Referer = 'https://imgur.com/';
    }
    return { uri: current, headers };
  }, [current]);

  return (
    <Image
      source={source}
      style={{ width: size, height: size, borderRadius: size * 0.12 }}
      contentFit="contain"
      cachePolicy="memory-disk"
      recyclingKey={current}
      transition={120}
      onError={() => {
        setIndex((i) => i + 1);
      }}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    color: colors.primary,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
