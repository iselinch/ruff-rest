import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getMilestones } from "@/api";
import { Icon } from "@/components/Icon";
import { SampleCaption } from "@/components/SampleCaption";
import { Screen } from "@/components/Screen";
import { date, duration } from "@/format";
import { BEST_TITLE, MILESTONE_KINDS, milestoneLine, milestoneTitle } from "@/milestoneWords";
import { colors, fonts, text } from "@/theme";
import type { Milestone } from "@/types";
import { useLoaded } from "@/useLoaded";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/**
 * Personal bests from the Pi (GET /api/milestones), and every time one was set or beaten, newest first.
 * The Pi decides what counts; this screen only shows it. Tapping an update opens that session's report.
 */
export default function Breakthroughs() {
  const router = useRouter();
  const milestones = useLoaded(getMilestones);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));
  const live = milestones?.source === "live";

  return (
    <Screen title="Breakthroughs" onBack={back}>
      {!milestones && <Text style={text.body}>Loading personal bests…</Text>}
      {milestones && (
        <>
          <View style={styles.card}>
            <View>
              <Text style={text.h2}>Personal bests</Text>
              <SampleCaption source={milestones.source} />
            </View>
            {MILESTONE_KINDS.map((kind) => {
              const best = milestones.bests[kind];
              return (
                <View key={kind} style={styles.best}>
                  <Text style={styles.label}>{BEST_TITLE[kind]}</Text>
                  <View style={styles.value}>
                    <Text style={text.body}>
                      {best ? duration(best.seconds * 1000) : "Not set yet"}
                    </Text>
                  </View>
                  {best && <Text style={text.caption}>Set on {date(best.at)}</Text>}
                </View>
              );
            })}
          </View>

          <Text style={text.h2}>Updates</Text>
          {milestones.updates.length === 0 && (
            <Text style={text.body}>
              Personal bests show up here after the first home-alone session.
            </Text>
          )}
          {milestones.updates.map((m) => (
            <Update
              key={`${m.sessionId} ${m.kind}`}
              milestone={m}
              onPress={live ? () => router.navigate(`/sessions/${m.sessionId}`) : undefined}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

function Update({ milestone, onPress }: { milestone: Milestone; onPress?: () => void }) {
  const title = milestoneTitle(milestone);
  const line = milestoneLine(milestone);
  const when = date(milestone.at);
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${title}. ${line}. ${when}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.update, pressed && styles.pressed]}
    >
      <View style={styles.words}>
        <Text style={[text.caption, styles.when]}>{when}</Text>
        <Text style={text.headline}>{title}</Text>
        <Text style={text.message}>{line}</Text>
      </View>
      <Icon name="party" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.historyCard, borderRadius: 10, padding: 20, gap: 16 },
  best: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 16, color: colors.black },
  value: {
    alignSelf: "flex-start",
    minHeight: 29,
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: colors.blue,
    justifyContent: "center",
  },
  update: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.historyCard,
    borderRadius: 10,
    padding: 14,
  },
  words: { flex: 1, gap: 2 },
  when: { color: colors.dateBrown },
  pressed: { opacity: 0.7 },
});
