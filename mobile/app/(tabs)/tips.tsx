import { StyleSheet, Text, View } from "react-native";

import { getNotifications } from "@/api";
import { Icon } from "@/components/Icon";
import { SampleCaption } from "@/components/SampleCaption";
import { Screen } from "@/components/Screen";
import { date, weekdayTime } from "@/format";
import { colors, text } from "@/theme";
import { useLoaded } from "@/useLoaded";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** The tab is called Tips in the Figma and leads to the notifications. */
export default function Tips() {
  const notifications = useLoaded(getNotifications) ?? [];
  return (
    <Screen title="Notification">
      {notifications.map((n) => (
        <View key={n.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={text.small}>{weekdayTime(n.at)}</Text>
            <Text style={text.small}>{date(n.at)}</Text>
          </View>
          <Text style={text.h2}>{n.title}</Text>
          <View style={styles.row}>
            <View style={styles.words}>
              <Text style={text.body}>{n.text}</Text>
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
