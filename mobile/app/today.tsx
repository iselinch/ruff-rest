import { type Href, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getTodaySessions, hasUrl } from "@/api";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { useDog } from "@/DogContext";
import { date, duration } from "@/format";
import { useLive } from "@/LiveContext";
import { addTotals } from "@/piSessions";
import { useSession } from "@/SessionContext";
import { colors, text } from "@/theme";
import type { PastSession } from "@/types";
import { useLoaded } from "@/useLoaded";
import { calmHeadline, span } from "@/words";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** Daily update: today's alone sessions, what they add up to, and the tip from each. */
export default function Today() {
  const router = useRouter();
  const { name } = useDog();
  const { dot, now } = useLive();
  const { status, lastSession } = useSession();
  // Wrapped, because null is also an answer: the Pi could not be reached.
  const answer = useLoaded(
    async () => ({ sessions: hasUrl() ? await getTodaySessions(now) : null }),
    `${dot === "red"} ${lastSession?.end}`,
  );
  const loaded = answer !== null;
  const sessions = answer?.sessions ?? null;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  return (
    <Screen title="Today" onBack={back}>
      <Text style={text.caption}>{date(now)}</Text>
      {status !== "idle" && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/training")}
          style={({ pressed }) => [styles.running, pressed && styles.pressed]}
        >
          <Text style={text.headline}>A session is running now. Tap to follow it.</Text>
        </Pressable>
      )}
      {loaded ? (
        <Body sessions={sessions} name={name} onOpen={(id) => router.navigate(`/sessions/${id}`)} />
      ) : (
        <Text style={text.body}>Loading today…</Text>
      )}
      <View style={styles.centre}>
        <PillButton
          label="See the week"
          color={colors.overviewButton}
          onPress={() => router.navigate("/training?range=1w" as Href)}
        />
      </View>
    </Screen>
  );
}

interface BodyProps {
  sessions: PastSession[] | null;
  name: string;
  onOpen: (id: number) => void;
}

function Body({ sessions, name, onOpen }: BodyProps) {
  if (!hasUrl()) {
    return (
      <Text style={text.body}>
        The app does not know the Pi&apos;s address yet, so there is nothing to show for today.
      </Text>
    );
  }
  if (sessions === null) {
    return (
      <Text style={text.body}>
        Could not reach the Pi. Check that the phone is on the same Wi-Fi as the Pi.
      </Text>
    );
  }
  if (sessions.length === 0) {
    return (
      <Text style={text.body}>
        No alone sessions yet today. Start one from Home when you leave.
      </Text>
    );
  }
  const totals = addTotals(sessions.map((s) => s.totals));
  const alone = sessions.reduce((sum, s) => sum + (s.end - s.start), 0);
  return (
    <>
      <View style={styles.summary}>
        <Text style={text.h2}>
          {`${sessions.length === 1 ? "1 session" : `${sessions.length} sessions`}, ${duration(alone)} alone`}
        </Text>
        <Text style={text.headline}>{calmHeadline(name, totals.calmMs, totals.totalMs)}</Text>
        {totals.longestCalmMs > 0 && (
          <Text style={text.message}>
            {`Longest calm stretch today: ${duration(totals.longestCalmMs)}`}
          </Text>
        )}
      </View>
      {sessions.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={`${span(s.start, s.end)}. ${calmHeadline(name, s.totals.calmMs, s.totals.totalMs)}`}
          onPress={() => onOpen(s.id)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={[text.caption, styles.when]}>
            {`${span(s.start, s.end)}, ${duration(s.end - s.start)}`}
          </Text>
          <Text style={text.headline}>{calmHeadline(name, s.totals.calmMs, s.totals.totalMs)}</Text>
          {s.tip && <Text style={text.tip}>{`Tip: ${s.tip.title}`}</Text>}
          {s.tip?.text.map((line) => (
            <Text key={line} style={text.tip}>
              {line}
            </Text>
          ))}
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: colors.card, borderRadius: 10, padding: 16, gap: 6 },
  running: { backgroundColor: colors.lightOrange, borderRadius: 10, padding: 14 },
  row: { backgroundColor: colors.historyCard, borderRadius: 10, padding: 14, gap: 4 },
  when: { color: colors.dateBrown },
  centre: { alignItems: "center", paddingVertical: 4 },
  pressed: { opacity: 0.7 },
});
