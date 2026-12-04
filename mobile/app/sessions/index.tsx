import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getDog, getPastSessions, hasUrl } from "@/api";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { date, duration } from "@/format";
import { colors, text } from "@/theme";
import type { PastSession } from "@/types";
import { useLoaded } from "@/useLoaded";
import { calmHeadline, span } from "@/words";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** Every ended session the Pi has stored, newest first. Tapping one opens its report. */
export default function PastSessions() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const name = useLoaded(getDog)?.name ?? "Your dog";
  const loaded = useLoaded(async () => ({ sessions: await getPastSessions() }), String(attempt));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  let body;
  if (!hasUrl()) {
    body = (
      <Text style={text.body}>
        The app does not know the Pi&apos;s address yet, so there are no past sessions to show.
      </Text>
    );
  } else if (!loaded) {
    body = <Text style={text.body}>Loading past sessions…</Text>;
  } else if (!loaded.sessions) {
    body = (
      <View style={styles.problem}>
        <Text style={text.body}>
          Could not reach the Pi. Check that the phone is on the same Wi-Fi as the Pi.
        </Text>
        <PillButton
          label="Try again"
          color={colors.paleBlue}
          onPress={() => setAttempt((n) => n + 1)}
        />
      </View>
    );
  } else if (loaded.sessions.length === 0) {
    body = <Text style={text.body}>No sessions yet. Finished sessions show up here.</Text>;
  } else {
    body = loaded.sessions.map((session) => (
      <Row
        key={session.id}
        session={session}
        name={name}
        onPress={() => router.navigate(`/sessions/${session.id}`)}
      />
    ));
  }

  return (
    <Screen title="Past sessions" onBack={back}>
      {body}
    </Screen>
  );
}

interface RowProps {
  session: PastSession;
  name: string;
  onPress: () => void;
}

function Row({ session, name, onPress }: RowProps) {
  const { start, end, totals, tip } = session;
  const when = `${date(start)}, ${span(start, end)}`;
  const headline = calmHeadline(name, totals.calmMs, totals.totalMs);
  const length = duration(end - start);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${when}. ${length}. ${headline}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={text.caption}>{when}</Text>
      <Text style={text.headline}>{headline}</Text>
      <Text style={text.message}>{length}</Text>
      {tip && <Text style={text.tip}>{tip.title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  problem: { gap: 12, alignItems: "flex-start" },
  row: { backgroundColor: colors.historyCard, borderRadius: 10, padding: 14, gap: 4 },
  pressed: { opacity: 0.7 },
});
