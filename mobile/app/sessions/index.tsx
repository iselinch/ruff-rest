import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getDog, getPastSessions, hasUrl } from "@/api";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { date, duration } from "@/format";
import { colors, text } from "@/theme";
import type { PastPage, PastSession } from "@/types";
import { useLoaded } from "@/useLoaded";
import { calmHeadline, span } from "@/words";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

type Status = "loading" | "ready" | "failed";

/** The ended sessions the Pi has stored, 10 at a time, newest first. Tapping one opens its report. */
export default function PastSessions() {
  const router = useRouter();
  const name = useLoaded(getDog)?.name ?? "Your dog";
  const [sessions, setSessions] = useState<PastSession[]>([]);
  const [next, setNext] = useState<Pick<PastPage, "more" | "next">>({ more: false, next: null });
  const [status, setStatus] = useState<Status>("loading");
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  /** Loads the first page, or the page after the ones shown when `before` is given. */
  const load = async (before?: number) => {
    setStatus("loading");
    const page = await getPastSessions(before);
    if (!page) return setStatus("failed");
    setSessions((shown) => (before === undefined ? page.sessions : [...shown, ...page.sessions]));
    setNext({ more: page.more, next: page.next });
    setStatus("ready");
  };

  useEffect(() => {
    // Loading from the Pi, the outside system this screen shows.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (hasUrl()) load();
  }, []);

  if (!hasUrl()) {
    return (
      <Screen title="Past sessions" onBack={back}>
        <Text style={text.body}>
          The app does not know the Pi&apos;s address yet, so there are no past sessions to show.
        </Text>
      </Screen>
    );
  }

  const retry = () => load(sessions.length === 0 ? undefined : (next.next ?? undefined));
  return (
    <Screen title="Past sessions" onBack={back}>
      {sessions.map((session) => (
        <Row
          key={session.id}
          session={session}
          name={name}
          onPress={() => router.navigate(`/sessions/${session.id}`)}
        />
      ))}
      {status === "loading" && <Text style={text.body}>Loading past sessions…</Text>}
      {status === "ready" && sessions.length === 0 && (
        <Text style={text.body}>No sessions yet. Finished sessions show up here.</Text>
      )}
      {status === "failed" && (
        <View style={styles.centre}>
          <Text style={text.body}>
            Could not reach the Pi. Check that the phone is on the same Wi-Fi as the Pi.
          </Text>
          <PillButton label="Try again" color={colors.paleBlue} onPress={retry} />
        </View>
      )}
      {status === "ready" && next.more && next.next !== null && (
        <View style={styles.centre}>
          <PillButton
            label="Show more"
            color={colors.overviewButton}
            onPress={() => load(next.next ?? undefined)}
          />
        </View>
      )}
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
      <Text style={[text.caption, styles.when]}>{when}</Text>
      <Text style={text.headline}>{headline}</Text>
      <Text style={text.message}>{length}</Text>
      {tip && <Text style={text.tip}>{tip.title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  centre: { gap: 12, alignItems: "center" },
  row: { backgroundColor: colors.historyCard, borderRadius: 10, padding: 14, gap: 4 },
  when: { color: colors.dateBrown },
  pressed: { opacity: 0.7 },
});
