import { StyleSheet, View } from "react-native";

import { useLive } from "../LiveContext";
import { DOT_LABEL } from "../status";
import { colors } from "../theme";

export function StatusDot() {
  const { dot } = useLive();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={DOT_LABEL[dot]}
      style={[styles.dot, { backgroundColor: colors.dot[dot] }]}
    />
  );
}

const styles = StyleSheet.create({
  // 14 px inside a 2 px white ring.
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.white },
});
