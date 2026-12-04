import { StyleSheet, Text, View } from "react-native";

import { milestoneLine } from "../milestoneWords";
import { colors, text } from "../theme";
import type { Milestone } from "../types";
import { PillButton } from "./Buttons";
import { Icon } from "./Icon";

interface Props {
  bests: Milestone[];
  /** Shows a button that opens the Breakthroughs screen. */
  onOpen?: () => void;
}

/** Shown under a session's report when the Pi says it set or beat a personal best. */
export function NewBestsCard({ bests, onOpen }: Props) {
  if (bests.length === 0) return null;
  const beaten = bests.some((b) => b.previousSeconds !== null);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={[text.headline, styles.words]}>
          {beaten ? "New personal best!" : "First personal bests set"}
        </Text>
        <Icon name="party" />
      </View>
      {bests.map((b) => (
        <Text key={b.kind} style={text.message}>
          {milestoneLine(b)}
        </Text>
      ))}
      {onOpen && (
        <View style={styles.button}>
          <PillButton label="See breakthroughs" color={colors.overviewButton} onPress={onOpen} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 10, padding: 18, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  words: { flex: 1 },
  button: { alignItems: "flex-start", paddingTop: 8 },
});
