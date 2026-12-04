import { StyleSheet, Text, View } from "react-native";

import { shortDuration } from "../format";
import { colors, text } from "../theme";
import type { Source } from "../types";
import { Icon } from "./Icon";
import { SampleCaption } from "./SampleCaption";

interface Props {
  when: string;
  headline: string;
  longestCalmMs: number;
  source: Source;
}

export function CardHeading({ when, headline, longestCalmMs, source }: Props) {
  return (
    <View style={styles.all}>
      <Text style={[text.caption, styles.when]}>{`Home alone session, ${when}`}</Text>
      <SampleCaption source={source} />
      <Text style={[text.headline, styles.headline]}>{headline}</Text>
      <View style={styles.row}>
        <View style={styles.longest}>
          <Icon name="star" />
          <Text style={[text.caption, styles.longestText]}>
            {`Longest calm: ${shortDuration(longestCalmMs)}`}
          </Text>
        </View>
        <Key color={colors.orange} label="Restless" />
        <Key color={colors.blue} label="Calm" />
      </View>
    </View>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.keyDot, { backgroundColor: color }]} />
      <Text style={text.caption}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 4 },
  when: { color: colors.dateBrown },
  headline: { marginTop: 4, marginBottom: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
  longest: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 18,
    paddingVertical: 3,
    borderRadius: 15,
    backgroundColor: colors.lightOrange,
  },
  longestText: { color: colors.brown },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyDot: { width: 15, height: 15, borderRadius: 8 },
});
