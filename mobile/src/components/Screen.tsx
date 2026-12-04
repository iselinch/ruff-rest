import type { ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, MARGIN, text } from "../theme";
import { StatusDot } from "./StatusDot";

interface Props {
  title: string;
  /** Drawn at the top right of the content, over the card. */
  art?: ReactNode;
  /** Shows a back button above the title, for screens outside the tabs. */
  onBack?: () => void;
  children: ReactNode;
}

/** Top bar with the status dot, a title and scrolling content. */
export function Screen({ title, art, onBack, children }: Props) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { paddingTop: top }]}>
        <View style={styles.barRow}>
          <Text style={[text.h1, styles.name]}>Ruff Rest</Text>
          <View>
            <View style={styles.avatar}>
              <Image
                source={require("../../assets/figma/dog-avatar.png")}
                style={styles.avatarDog}
              />
            </View>
            <View style={styles.dot}>
              <StatusDot />
            </View>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {onBack && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Text style={text.body}>‹ Back</Text>
          </Pressable>
        )}
        {art}
        <Text accessibilityRole="header" style={[text.h1, art ? styles.lowTitle : null]}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lavender },
  bar: { backgroundColor: colors.turquoise, paddingHorizontal: MARGIN },
  barRow: {
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  name: { color: colors.white, flexShrink: 1 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: colors.lavender,
    alignItems: "center",
  },
  avatarDog: { width: 54, height: 59, marginTop: -3 },
  dot: { position: "absolute", right: -1, bottom: -1 },
  content: { padding: MARGIN, paddingTop: 10, paddingBottom: 24, gap: 12 },
  lowTitle: { marginTop: 24 },
  back: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  pressed: { opacity: 0.7 },
});
