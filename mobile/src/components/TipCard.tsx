import { StyleSheet, Text, View } from "react-native";

import { colors, text } from "../theme";
import type { Tip } from "../types";
import { Icon } from "./Icon";
import { SampleCaption } from "./SampleCaption";

export function TipCard({ tip }: { tip: Tip }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.words}>
          <Text style={text.headline}>{tip.title}</Text>
          <SampleCaption source={tip.source} />
        </View>
        <Icon name="bone" />
      </View>
      {tip.text.map((line) => (
        <Text key={line} style={text.tip}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.peach, borderRadius: 5, padding: 18, gap: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  words: { flex: 1, gap: 2 },
});
