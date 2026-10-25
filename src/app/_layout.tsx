import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { AppAlertHost } from '@/components/AppAlertHost';
import { LanguageProvider, useLanguage } from '@/context/LanguageContext';
import { ChannelsProvider } from '@/context/ChannelsContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { RecordingsProvider } from '@/context/RecordingsContext';
import { useEffect } from 'react';
import { colors } from '@/theme/colors';
import { useOccasionalPlayReviewPrompt } from '@/hooks/useOccasionalPlayReviewPrompt';

// Ad initialization & UMP consent (safe for Expo Go)
let mobileAdsInit: any = null;
let AdsConsentModule: any = null;
try {
  const ads = require('react-native-google-mobile-ads');
  mobileAdsInit = ads.default;
  AdsConsentModule = ads.AdsConsent;
} catch {}

SplashScreen.setOptions({
  duration: 400,
  fade: true,
});

export default function RootLayout() {
  useEffect(() => {
    if (!mobileAdsInit) return;
    const initAds = async () => {
      try {
        await AdsConsentModule?.gatherConsent?.();
        await Promise.race([
          mobileAdsInit().initialize(),
          new Promise((resolve) => setTimeout(resolve, 4000)),
        ]);
      } catch (err: any) {
        console.warn('[AdMob UMP] Init failed:', err?.message);
      }
    };
    initAds();
  }, []);

  return (
    <LanguageProvider>
      <ChannelsProvider>
        <FavoritesProvider>
          <RecordingsProvider>
            <RootNavigator />
          </RecordingsProvider>
        </FavoritesProvider>
      </ChannelsProvider>
    </LanguageProvider>
  );
}

function RootNavigator() {
  const { t } = useLanguage();
  useOccasionalPlayReviewPrompt();

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background },
          headerBackTitle: t('nav.back'),
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="watch/[id]"
          options={{
            title: t('badge.live'),
            presentation: 'card',
            headerBackTitle: t('nav.back'),
          }}
        />
        <Stack.Screen
          name="listen/[id]"
          options={{
            title: t('tab.radio'),
            presentation: 'card',
            headerBackTitle: t('nav.back'),
          }}
        />
      </Stack>
      <AppAlertHost />
    </>
  );
}
