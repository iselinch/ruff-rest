import { StyleSheet, Text, View } from "react-native";

import { clock, clockSeconds } from "../format";
import { colors, text } from "../theme";
import type { DogState, Segment } from "../types";

const MAX_LINES = 6;

interface Props {
  segments: Segment[];
  start: number;
  end: number;
  exactTimes: boolean;
}

/** The session as a row of coloured stretches, with their times below. */
export function Timeline({ segments, start, end, exactTimes }: Props) {
  const time = end - start < 10 * 60_000 ? clockSeconds : clock;
  return (
    <View style={styles.all}>
      <Text style={text.body}>Session overview</Text>
      <View style={styles.row}>
        {segments.map((s) => (
          <View
            key={s.start}
            style={[
              styles.blob,
              {
                flexGrow: s.end - s.start,
                backgroundColor: s.state === "resting" ? colors.blue : colors.orange,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.ends}>
        <Text style={text.small}>{time(start)}</Text>
        <Text style={text.small}>{time(end)}</Text>
      </View>
      {exactTimes && (
        <View style={styles.columns}>
          {(["restless", "resting"] as const).map((state) => (
            <Times key={state} state={state} segments={segments} time={time} />
          ))}
        </View>
      )}
    </View>
  );
}

interface TimesProps {
  state: DogState;
  segments: Segment[];
  time: (ms: number) => string;
}

function Times({ state, segments, time }: TimesProps) {
  const own = segments.filter((s) => s.state === state);
  return (
    <View style={styles.column}>
      <View
        accessible
        accessibilityLabel={state === "resting" ? "Calm" : "Restless"}
        style={[styles.key, { backgroundColor: state === "resting" ? colors.blue : colors.orange }]}
      />
      <View style={styles.lines}>
        {own.slice(0, MAX_LINES).map((s) => (
          <Text key={s.start} style={text.small}>
            {`Kl ${time(s.start)} - ${time(s.end)}`}
          </Text>
        ))}
        {own.length > MAX_LINES && (
          <Text style={text.small}>{`and ${own.length - MAX_LINES} more`}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 8 },
  row: { flexDirection: "row", gap: 3, marginTop: 8 },
  blob: { minWidth: 4, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.black },
  ends: { flexDirection: "row", justifyContent: "space-between" },
  columns: { flexDirection: "row", gap: 8, marginTop: 8 },
  column: { flex: 1, flexDirection: "row", gap: 8 },
  key: {
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.black,
    marginTop: 2,
  },
  lines: { flex: 1, gap: 5 },
});
