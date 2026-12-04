import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { getSession } from "@/api";
import { PillButton } from "@/components/Buttons";
import { NewBestsCard } from "@/components/NewBestsCard";
import { Screen } from "@/components/Screen";
import { SessionCard } from "@/components/SessionCard";
import { TipCard } from "@/components/TipCard";
import { date } from "@/format";
import { colors, text } from "@/theme";
import { useLoaded } from "@/useLoaded";
import { calmHeadline, sessionMessage, span } from "@/words";
import { useDog } from "@/DogContext";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** The report of one past session, as the Pi stored it. */
export default function PastSession() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [attempt, setAttempt] = useState(0);
  const { name } = useDog();
  const loaded = useLoaded(
    async () => ({ session: await getSession(Number(id)) }),
    `${id} ${attempt}`,
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace("/sessions"));
  const session = loaded?.session;

  return (
    <Screen title="Session report" onBack={back}>
      {!loaded && <Text style={text.body}>Loading the session…</Text>}
      {loaded && !session && (
        <View style={styles.problem}>
          <Text style={text.body}>Could not load this session from the Pi.</Text>
          <PillButton
            label="Try again"
            color={colors.paleBlue}
            onPress={() => setAttempt((n) => n + 1)}
          />
        </View>
      )}
      {session && (
        <>
          <SessionCard
            history
            when={`${date(session.start)}, ${span(session.start, session.end)}`}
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
          {session.newBests && (
            <NewBestsCard
              bests={session.newBests}
              onOpen={() => router.navigate("/breakthroughs")}
            />
          )}
          {session.tip && (
            <>
              <TipCard tip={session.tip} />
              <Text style={text.caption}>This is a suggestion, not a diagnosis. You decide.</Text>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  problem: { gap: 12, alignItems: "flex-start" },
});
