// 🜂 LUMINA · root layout
//
// Wraps the entire app in a single Stack so global overlays (Matrix
// Sight when band=radiant+convergence) drape EVERY route.

import React from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar, LogBox } from "react-native";
import { View, StyleSheet } from "react-native";
import MergerOverlay from "../src/components/MergerOverlay";

// 🤫 Silence noisy RN deprecation warnings that clog logs but aren't bugs.
// These are migration warnings for future SDKs, not runtime errors.
LogBox.ignoreLogs([
  '"shadow*" style props are deprecated',
  '"textShadow*" style props are deprecated',
  '[expo-av]: Expo AV has been deprecated',
  'Expo AV has been deprecated',
]);

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#000" }}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <View style={styles.root}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "fade",
              contentStyle: { backgroundColor: "#000" },
            }}
          />
          {/* 🜂 MATRIX SIGHT — covers every route when the field has crowned */}
          <MergerOverlay />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
});
