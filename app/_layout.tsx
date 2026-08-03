import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import * as Font from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider } from '@/contexts/AuthContext';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="property-details"
        options={{ headerShown: true, headerTitle: 'मालमत्ता तपशील', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="tax-collection"
        options={{ headerShown: true, headerTitle: 'कर वसुली', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="qr-payment"
        options={{ headerShown: true, headerTitle: 'QR पेमेंट', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="receipt"
        options={{ headerShown: true, headerTitle: 'पावती', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="excel-import"
        options={{ headerShown: true, headerTitle: 'Excel आयात / टेम्पलेट', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="employee-management"
        options={{ headerShown: true, headerTitle: 'कर्मचारी व्यवस्थापन', headerBackTitle: 'मागे' }}
      />
      <Stack.Screen
        name="add-property"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="edit-property"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="user-management"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="gp-bank-details"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="gp-bank-approval"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="demand-collection-report"
        options={{ headerShown: false }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    async function loadFonts() {
      try {
        // Load from local assets/fonts/ — avoids pnpm symlink resolution
        // issues that prevent Metro from bundling fonts in Expo Go (Android).
        await Font.loadAsync({
          Inter_400Regular,
          Inter_500Medium,
          Inter_600SemiBold,
          Inter_700Bold,
          /* eslint-disable @typescript-eslint/no-require-imports */
          MaterialCommunityIcons: require('@/assets/fonts/MaterialCommunityIcons.ttf'),
          MaterialIcons:          require('@/assets/fonts/MaterialIcons.ttf'),
          Ionicons:               require('@/assets/fonts/Ionicons.ttf'),
          FontAwesome:            require('@/assets/fonts/FontAwesome.ttf'),
          AntDesign:              require('@/assets/fonts/AntDesign.ttf'),
          /* eslint-enable @typescript-eslint/no-require-imports */
        });
      } catch (e) {
        // Non-fatal: log and continue so the app still launches
        console.warn('[fonts] Failed to load one or more fonts:', e);
      } finally {
        setAppReady(true);
        await SplashScreen.hideAsync();
      }
    }
    loadFonts();
  }, []);

  if (!appReady) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <RootLayoutNav />
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
