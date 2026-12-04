import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { getNotifications } from "@/api";
import { Icon } from "@/components/Icon";
import { SampleCaption } from "@/components/SampleCaption";
import { Screen } from "@/components/Screen";
import { useDog } from "@/DogContext";
import { date, weekdayTime } from "@/format";
import { sampleDog } from "@/sampleData";
import { colors, text } from "@/theme";
import { useLoaded } from "@/useLoaded";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** The notifications the app has had. Opened from Profile and from the Tips tab. */
export default function Notifications() {
  const router = useRouter();
  const { name } = useDog();
  const notifications = useLoaded(getNotifications) ?? [];
  const back = () => (router.canGoBack() ? router.back() : router.replace("/tips"));
  // The sample texts name the sample dog, so they use the owner's dog's name instead.
  const named = (words: string) => words.replaceAll(sampleDog.name, name);
  return (
    <Screen title="Notifications" onBack={back}>
      {notifications.map((n) => (
        <View key={n.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={text.small}>{weekdayTime(n.at)}</Text>
            <Text style={text.small}>{date(n.at)}</Text>
          </View>
          <Text style={text.h2}>{named(n.title)}</Text>
          <View style={styles.row}>
            <View style={styles.words}>
              <Text style={text.body}>{named(n.text)}</Text>
              <SampleCaption source={n.source} />
            </View>
            <Icon name="party" />
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.historyCard,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 4,
    marginBottom: 8,
  },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  words: { flex: 1, gap: 6 },
});
