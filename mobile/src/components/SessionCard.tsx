import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { colors, text } from "../theme";
import type { Pattern, Segment, Source, Totals } from "../types";
import { PillButton } from "./Buttons";
import { CardHeading } from "./CardHeading";
import { Icon } from "./Icon";
import { PieChart } from "./PieChart";
import { StairGraph } from "./StairGraph";
import { Timeline } from "./Timeline";

type CardView = "graph" | "percent" | "overview";

interface Props {
  when: string;
  headline: string;
  start: number;
  end: number;
  segments: Segment[];
  exactTimes: boolean;
  totals: Totals;
  settledAt: number | null;
  pattern: Pattern;
  source: Source;
  message: string[];
  /** Shows the bell on the message, as in the current session. */
  bell?: boolean;
  /** The history layout: opens on the pie, with the timeline below it. */
  history?: boolean;
}

export function SessionCard(props: Props) {
  const { start, end, segments, exactTimes, totals, message, history = false } = props;
  const [view, setView] = useState<CardView>(history ? "percent" : "graph");

  const graph = (
    <PillButton label="Graph" color={colors.paleBlue} onPress={() => setView("graph")} />
  );
  const percent = (
    <PillButton label="Percent %" color={colors.percentButton} onPress={() => setView("percent")} />
  );
  const overview = (
    <PillButton
      label="Session overview"
      color={colors.overviewButton}
      onPress={() => setView("overview")}
    />
  );

  return (
    <View style={[styles.card, history && styles.historyCard]}>
      <CardHeading
        when={props.when}
        headline={props.headline}
        longestCalmMs={totals.longestCalmMs}
        source={props.source}
      />
      {view === "graph" && (
        <>
          <StairGraph
            segments={segments}
            start={start}
            end={end}
            settledAt={props.settledAt}
            exactTimes={exactTimes}
          />
          {message.length > 0 && <Message lines={message} bell={props.bell} />}
        </>
      )}
      {view === "percent" && <DogAndPie pattern={props.pattern} calmShare={totals.calmShare} />}
      {(view === "overview" || (history && view === "percent")) && (
        <Timeline segments={segments} start={start} end={end} exactTimes={exactTimes} />
      )}
      <View style={styles.buttons}>
        {view !== "graph" && graph}
        {view !== "overview" && !history && overview}
        {view !== "percent" && percent}
      </View>
    </View>
  );
}

interface DogAndPieProps {
  pattern: Pattern;
  calmShare: number | null;
}

export function DogAndPie({ pattern, calmShare }: DogAndPieProps) {
  const irregular = pattern === "irregular";
  return (
    <View style={styles.dogAndPie}>
      <Image
        accessibilityLabel={irregular ? "Irregular pattern" : "Usual pattern"}
        source={
          irregular
            ? require("../../assets/figma/dog-sad.png")
            : require("../../assets/figma/dog-happy.png")
        }
        resizeMode="contain"
        style={styles.dog}
      />
      <PieChart calmShare={calmShare} />
    </View>
  );
}

function Message({ lines, bell }: { lines: string[]; bell?: boolean }) {
  return (
    <View style={styles.message}>
      {bell && (
        <View style={styles.bell}>
          <Icon name="bell" />
        </View>
      )}
      {lines.map((line) => (
        <Text key={line} style={text.message}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 5, padding: 14, gap: 16 },
  historyCard: { backgroundColor: colors.historyCard, borderRadius: 10 },
  buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 20 },
  dogAndPie: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 8,
  },
  dog: { width: 140, height: 165 },
  message: {
    backgroundColor: colors.peach,
    borderRadius: 10,
    paddingVertical: 15,
    paddingHorizontal: 20,
    gap: 8,
  },
  bell: { position: "absolute", left: -8, top: -10, transform: [{ rotate: "14deg" }] },
});
