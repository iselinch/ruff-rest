import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { getLastSession, getTip } from "@/api";
import { PillButton, RoundButton } from "@/components/Buttons";
import { PlayingDog } from "@/components/PlayingDog";
import { NewBestsCard } from "@/components/NewBestsCard";
import { Screen } from "@/components/Screen";
import { SessionCard } from "@/components/SessionCard";
import { TipCard } from "@/components/TipCard";
import { useLive } from "@/LiveContext";
import { newest } from "@/piSessions";
import { useSession } from "@/SessionContext";
import { colors } from "@/theme";
import { useLoaded } from "@/useLoaded";
import { calmHeadline, sessionMessage, span } from "@/words";
import { useDog } from "@/DogContext";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

export default function Home() {
  const router = useRouter();
  const { dot, now } = useLive();
  const { status, lastSession, play } = useSession();
  const { name } = useDog();
  const sampleTip = useLoaded(getTip);
  const running = status !== "idle";
  const stored = useLoaded(() => getLastSession(now), `${dot === "red"} ${running}`);

  const session = newest(lastSession, stored);
  const tip = session?.tip ?? sampleTip;
  const start = () => {
    if (!running) play();
    router.navigate("/training");
  };

  return (
    // A new key when a session ends, so that its report is shown from the top.
    <Screen key={lastSession?.start} title="Last session" art={<PlayingDog />}>
      {session && (
        <SessionCard
          key={session.start}
          when={span(session.start, session.end)}
          headline={calmHeadline(name, session.totals.calmMs, session.totals.totalMs)}
          start={session.start}
          end={session.end}
          segments={session.segments}
          exactTimes={session.exactTimes}
          totals={session.totals}
          settledAt={session.settledAt}
          pattern={session.pattern}
          source={session.source}
          message={sessionMessage(session)}
        />
      )}
      {session?.newBests && (
        <NewBestsCard bests={session.newBests} onOpen={() => router.navigate("/breakthroughs")} />
      )}
      {tip && <TipCard tip={tip} when={session?.tip ? "From your last session" : undefined} />}
      <View style={styles.past}>
        <PillButton
          label="Past sessions"
          color={colors.overviewButton}
          onPress={() => router.navigate("/sessions")}
        />
      </View>
      <View style={styles.play}>
        <RoundButton
          icon="play"
          label={running ? "Go to the current session" : "Start a session"}
          size={150}
          onPress={start}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  play: { alignItems: "center" },
  past: { alignItems: "center", paddingVertical: 4 },
});
