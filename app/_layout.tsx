import React from 'react';
import { Stack } from 'expo-router';
import { PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useThemeMode } from '../context/ThemeContext';
import { MoneyExLight, MoneyExDark } from '../theme';

function AppContent() {
    const { isDark } = useThemeMode();
    const theme = isDark ? MoneyExDark : MoneyExLight;

    return (
        <PaperProvider theme={theme}>
            {/* App is intentionally always-dark right now — every screen hardcodes
                its own dark palette rather than reading useAppColors(). Tying the
                status bar to system theme caused black icons on a black bar the
                moment the phone switched to light mode. Hardcode 'light' (white
                icons) until the screens actually support light mode end to end. */}
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="(modals)" options={{ presentation: 'modal' }} />
                <Stack.Screen name="+not-found" />
                <Stack.Screen name="recurring" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="add-expense" options={{ presentation: 'modal', headerShown: false, animation: 'slide_from_bottom' }} />
            </Stack>
        </PaperProvider>
    );
}

export default function RootLayout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider>
                <AppContent />
            </ThemeProvider>
        </GestureHandlerRootView>
    );
}