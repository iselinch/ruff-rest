import type { TabTriggerSlotProps } from "expo-router/ui";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, text } from "../theme";
import { Icon } from "./Icon";

interface Props extends Omit<TabTriggerSlotProps, "ref"> {
  icon: "home" | "training" | "profile" | "tips";
  label: string;
}

/** Gets its press handlers and focus from the TabTrigger around it. */
export function TabButton({ icon, label, isFocused, ...trigger }: Props) {
  return (
    <Pressable
      {...trigger}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={label}
      style={styles.tab}
    >
      <View style={[styles.mark, isFocused && styles.marked]} />
      <View style={styles.icon}>
        <Icon name={icon} width={48} />
      </View>
      <Text style={[text.caption, styles.label]}>{label}</Text>
      <View style={[styles.mark, isFocused && styles.marked]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: { alignItems: "center", minWidth: 60, minHeight: 80 },
  mark: { width: 47, height: 8, backgroundColor: "transparent" },
  marked: { backgroundColor: colors.blue },
  // The exported icons have empty space above and below.
  icon: { height: 45, justifyContent: "center", overflow: "hidden" },
  label: { color: colors.black, marginBottom: 6 },
});
