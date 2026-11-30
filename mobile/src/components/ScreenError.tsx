import type { ErrorBoundaryProps } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, MARGIN, text } from "../theme";

/**
 * Shown instead of a screen that broke, so that the app does not close. Every route exports it as
 * ErrorBoundary. Uses no context: that may be what broke.
 */
export function ScreenError({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={text.h2}>
        Something went wrong
      </Text>
      <Text style={[text.body, styles.words]}>This screen could not be shown.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
        <Text style={text.body}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: MARGIN,
    backgroundColor: colors.lavender,
  },
  words: { textAlign: "center" },
  button: {
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 28,
    justifyContent: "center",
    backgroundColor: colors.lightOrange,
  },
});
