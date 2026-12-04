import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getRange, getToday } from "../api";
import { dateSpan } from "../format";
import { useLive } from "../LiveContext";
import { newest } from "../piSessions";
import { useSession } from "../SessionContext";
import { colors, text } from "../theme";
import type { LongRange, Range } from "../types";
import { useLoaded } from "../useLoaded";
import { calmHeadline, sessionMessage, span } from "../words";
import { PillButton } from "./Buttons";
import { CardHeading } from "./CardHeading";
import { DayBars } from "./DayBars";
import { Screen } from "./Screen";
import { DogAndPie, SessionCard } from "./SessionCard";
import { useDog } from "../DogContext";

const RANGES: { range: Range; label: string; spoken: string }[] = [
  { range: "today", label: "Today", spoken: "Today" },
  { range: "1w", label: "1w", spoken: "One week" },
  { range: "4w", label: "4w", spoken: "Four weeks" },
  { range: "3m", label: "3m", spoken: "Three months" },
];

const isRange = (value: unknown): value is Range => RANGES.some((r) => r.range === value);

export function History() {
  const router = useRouter();
  // The Profile screen's "Weekly summaries" opens this with ?range=1w.
  const { range: asked } = useLocalSearchParams<{ range?: string }>();
  const [range, setRange] = useState<Range>(isRange(asked) ? asked : "today");
  // A new ?range while the tab stays open picks that range too.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (isRange(asked)) setRange(asked);
  }
  const { name } = useDog();
  return (
    <Screen title="History">
      <View style={styles.ranges}>
        {RANGES.map((r) => (
          <Pressable
            key={r.range}
            accessibilityRole="tab"
            accessibilityLabel={r.spoken}
            accessibilityState={{ selected: r.range === range }}
            hitSlop={4}
            onPress={() => setRange(r.range)}
            style={styles.range}
          >
            <Text style={[text.body, styles.rangeText, r.range === range && styles.chosen]}>
              {r.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {range === "today" ? <Today name={name} /> : <Longer key={range} name={name} range={range} />}
      <View style={styles.past}>
        <PillButton
          label="Past sessions"
          color={colors.overviewButton}
          onPress={() => router.navigate("/sessions")}
        />
      </View>
    </Screen>
  );
}

function Today({ name }: { name: string }) {
  const { now, dot } = useLive();
  const { lastSession } = useSession();
  const stored = useLoaded(() => getToday(now), String(dot === "red"));
  const session = newest(lastSession, stored);
  if (!session) return null;
  const { start, end, segments, exactTimes, totals, settledAt, pattern, source } = session;
  return (
    <SessionCard
      key={start}
      history
      when={span(start, end)}
      headline={calmHeadline(name, totals.calmMs, totals.totalMs)}
      start={start}
      end={end}
      segments={segments}
      exactTimes={exactTimes}
      totals={totals}
      settledAt={settledAt}
      pattern={pattern}
      source={source}
      message={sessionMessage(session)}
    />
  );
}

function Longer({ name, range }: { name: string; range: LongRange }) {
  const { now, dot } = useLive();
  const history = useLoaded(() => getRange(range, now), String(dot === "red"));
  if (!history) return null;
  const { start, end, totals, days, pattern, source } = history;
  return (
    <View style={styles.card}>
      <CardHeading
        when={dateSpan(start, end)}
        headline={calmHeadline(name, totals.calmMs, totals.totalMs)}
        longestCalmMs={totals.longestCalmMs}
        source={source}
      />
      <DogAndPie pattern={pattern} calmShare={totals.calmShare} />
      <DayBars days={days} />
    </View>
  );
}

const styles = StyleSheet.create({
  ranges: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    backgroundColor: colors.rangeBar,
    borderRadius: 10,
  },
  range: { minHeight: 40, minWidth: 48, alignItems: "center", justifyContent: "center" },
  rangeText: { color: colors.rangeText },
  chosen: { textDecorationLine: "underline" },
  past: { alignItems: "center", paddingVertical: 4 },
  card: { backgroundColor: colors.historyCard, borderRadius: 10, padding: 14, gap: 20 },
});
