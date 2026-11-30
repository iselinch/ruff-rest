import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fonts } from "../theme";
import { Icon } from "./Icon";

interface RoundProps {
  icon: "play" | "pause" | "stop";
  label: string;
  size: number;
  onPress: () => void;
}

export function RoundButton({ icon, label, size, onPress }: RoundProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} width={size} />
    </Pressable>
  );
}

interface PillProps {
  label: string;
  color: string;
  onPress: () => void;
}

export function PillButton({ label, color, onPress }: PillProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: color }, pressed && styles.pressed]}
    >
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: {
    backgroundColor: colors.lightOrange,
    boxShadow: "0px 4px 4px rgba(0, 0, 0, 0.2)",
  },
  // 30 high in the Figma; hitSlop brings the touch area to 46.
  pill: {
    minHeight: 30,
    borderRadius: 15,
    paddingHorizontal: 13,
    justifyContent: "center",
    boxShadow: "0px 4px 2.8px rgba(0, 0, 0, 0.2)",
  },
  pillText: { fontFamily: fonts.regular, fontSize: 15, color: colors.black },
  pressed: { opacity: 0.7 },
});
