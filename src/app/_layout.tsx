import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChannelsProvider } from '@/context/ChannelsContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  return (
    <ChannelsProvider>
      <FavoritesProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="watch/[id]"
            options={{
              title: 'Live',
              presentation: 'card',
              headerBackTitle: 'Back',
            }}
          />
          <Stack.Screen
            name="listen/[id]"
            options={{
              title: 'Radio',
              presentation: 'card',
              headerBackTitle: 'Back',
            }}
          />
        </Stack>
      </FavoritesProvider>
    </ChannelsProvider>
  );
}
