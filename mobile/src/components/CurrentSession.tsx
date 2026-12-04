import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { getTip } from "../api";
import { clock, duration } from "../format";
import { useLive } from "../LiveContext";
import { currentRun, summarize } from "../segments";
import { useSession } from "../SessionContext";
import { useLoaded } from "../useLoaded";
import { liveMessage } from "../words";
import { RoundButton } from "./Buttons";
import { PlayingDog } from "./PlayingDog";
import { Screen } from "./Screen";
import { SessionCard } from "./SessionCard";
import { TipCard } from "./TipCard";
import { useDog } from "../DogContext";

/** Smaller than the Figma's 150. */
const BUTTON = 100;

export function CurrentSession() {
  const router = useRouter();
  const { now, dot } = useLive();
  const { status, segments, startedAt, settled, play, pause, stop } = useSession();
  const { name } = useDog();
  const tip = useLoaded(getTip);

  const start = startedAt ?? now;
  const totals = summarize(segments);
  const run = status === "running" && dot !== "red" ? currentRun(segments, now) : null;

  const headline = () => {
    if (dot === "red") return "No data from the harness right now";
    if (status === "paused") return "Session paused";
    if (!run) return "Waiting for data from the harness";
    const state = run.state === "resting" ? "calm" : "restless";
    return `${name} has been ${state} the last ${duration(run.end - run.start)}`;
  };

  const finish = () => {
    stop();
    router.navigate("/home");
  };

  return (
    <Screen title="Current session" art={<PlayingDog />}>
      <SessionCard
        when={`${clock(start)} to now`}
        headline={headline()}
        start={start}
        end={Math.max(now, segments.at(-1)?.end ?? now)}
        segments={segments}
        exactTimes
        totals={totals}
        settledAt={null}
        pattern="usual"
        source="live"
        message={liveMessage(run, settled, totals.longestCalmMs)}
        bell
      />
      {tip && <TipCard tip={tip} />}
      <View style={styles.buttons}>
        {status === "paused" ? (
          <RoundButton icon="play" label="Continue the session" size={BUTTON} onPress={play} />
        ) : (
          <RoundButton icon="pause" label="Pause the session" size={BUTTON} onPress={pause} />
        )}
        <RoundButton icon="stop" label="Stop the session" size={BUTTON} onPress={finish} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: "row", justifyContent: "center", gap: 32 },
});
