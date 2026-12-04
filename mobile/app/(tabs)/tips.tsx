import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { getPastSessions, getTip, hasUrl } from "@/api";
import { PillButton } from "@/components/Buttons";
import { Screen } from "@/components/Screen";
import { TipCard } from "@/components/TipCard";
import { useLive } from "@/LiveContext";
import { date } from "@/format";
import { useSession } from "@/SessionContext";
import { colors, text } from "@/theme";
import { useLoaded } from "@/useLoaded";
import { span } from "@/words";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

const SUGGESTION = "Every tip is a suggestion, not a diagnosis. You decide what fits your dog.";

/** The Pi's tip from each recent session, newest first, then a general tip. */
export default function Tips() {
  const router = useRouter();
  const { dot } = useLive();
  const { lastSession } = useSession();
  // Loaded again when the Pi comes back or a session ends, so a new tip shows up.
  const page = useLoaded(
    () => (hasUrl() ? getPastSessions() : Promise.resolve(null)),
    `${dot === "red"} ${lastSession?.end}`,
  );
  const general = useLoaded(getTip);
  const withTips = (page?.sessions ?? []).filter((s) => s.tip !== null);

  return (
    <Screen title="Tips">
      <Text style={text.caption}>{SUGGESTION}</Text>
      {withTips.length > 0 && <Text style={text.h2}>From your sessions</Text>}
      {withTips.map((s, i) => (
        <TipCard
          key={s.id}
          tip={s.tip!}
          when={`${i === 0 ? "Last session" : "Session"}, ${date(s.start)}, ${span(s.start, s.end)}`}
        />
      ))}
      {page && withTips.length === 0 && (
        <Text style={text.body}>Tips from your sessions show up here when a session ends.</Text>
      )}
      {general && (
        <>
          <Text style={text.h2}>Tips and tricks</Text>
          <TipCard tip={general} />
        </>
      )}
      <View style={styles.more}>
        <PillButton
          label="Notifications"
          color={colors.overviewButton}
          onPress={() => router.navigate("/notifications")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  more: { alignItems: "center", paddingVertical: 4 },
});
