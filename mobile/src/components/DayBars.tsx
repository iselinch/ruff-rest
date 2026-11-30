import { StyleSheet, Text, View } from "react-native";

import { dayMonth, percent } from "../format";
import { colors, text } from "../theme";
import type { DayTotals } from "../types";

const HEIGHT = 107;
/** As many as the Figma has room for. */
const MAX_DAYS = 7;

/** One bar per day with sessions, newest day last. */
export function DayBars({ days }: { days: DayTotals[] }) {
  return (
    <View style={styles.all}>
      <Text style={text.body}>Session overview</Text>
      <View style={styles.row}>
        {days.slice(-MAX_DAYS).map(({ day, totals }) => {
          const share = totals.calmShare;
          const label = share === null ? "no data" : `calm ${percent(share).calm} percent`;
          return (
            <View key={day} accessible accessibilityLabel={`${dayMonth(day)}, ${label}`}>
              <View style={styles.bar}>
                {share !== null && (
                  <>
                    <View style={[styles.restless, { flex: 1 - share }]} />
                    <View style={[styles.calm, { flex: share }]} />
                  </>
                )}
              </View>
              <Text style={text.small}>{dayMonth(day)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 16 },
  row: { flexDirection: "row", justifyContent: "space-around" },
  bar: {
    alignSelf: "center",
    width: 10,
    height: HEIGHT,
    marginBottom: 5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.black,
    overflow: "hidden",
  },
  restless: { backgroundColor: colors.orange },
  calm: { backgroundColor: colors.blue, borderTopWidth: 1, borderColor: colors.black },
});
