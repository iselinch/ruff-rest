import type { ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { getDog } from "@/api";
import { Icon } from "@/components/Icon";
import { SampleCaption } from "@/components/SampleCaption";
import { Screen } from "@/components/Screen";
import { colors, fonts, text } from "@/theme";
import { useLoaded } from "@/useLoaded";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** Edit and the notification choices are drawn but do nothing yet. */
export default function Profile() {
  const dog = useLoaded(getDog);
  return (
    <Screen title="Profile">
      {dog && (
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <View>
              <Text style={text.h2}>My information</Text>
              <SampleCaption source={dog.source} />
            </View>
            <View style={styles.edit}>
              <Icon name="pen" />
              <Text style={styles.editText}>Edit</Text>
            </View>
          </View>
          <View style={styles.info}>
            <Image
              accessibilityLabel={`Photo of ${dog.name}`}
              source={require("../../assets/figma/puppy.png")}
              style={styles.photo}
            />
            <View style={styles.fields}>
              <Field label="Name" value={dog.fullName} />
              <Field label="Birthday" value={dog.birthday} calendar />
              <Field label="Breed" value={dog.breed} />
            </View>
          </View>
          <View style={styles.motto}>
            <Text style={text.body}>{dog.motto}</Text>
          </View>
        </View>
      )}
      <View style={styles.card}>
        <Text style={text.h2}>Notifications</Text>
        <View style={styles.choices}>
          <Choice label="Tips and tricks">
            <Icon name="icontips" width={100} />
          </Choice>
          <Choice label="Daily updates">
            <Icon name="daily" />
          </Choice>
          <Choice label="Weekly summaries">
            <Icon name="weekly" />
          </Choice>
          <Choice label="Breakthroughs">
            <Icon name="breakthrough" width={100} />
          </Choice>
        </View>
      </View>
    </Screen>
  );
}

function Field({ label, value, calendar }: { label: string; value: string; calendar?: boolean }) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {calendar && <Icon name="calendar" />}
      </View>
      <View style={styles.value}>
        <Text style={text.body}>{value}</Text>
      </View>
    </View>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.choice}>
      <View style={styles.circle}>{children}</View>
      <Text style={[text.body, styles.choiceText]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.historyCard,
    borderRadius: 10,
    padding: 20,
    gap: 16,
    marginBottom: 12,
  },
  titleRow: { flexDirection: "row", justifyContent: "space-between" },
  edit: { alignItems: "center", gap: 4 },
  editText: { fontFamily: fonts.light, fontSize: 14, color: colors.black },
  info: { flexDirection: "row", gap: 24 },
  photo: { width: 106, height: 140 },
  fields: { flex: 1, gap: 20 },
  field: { gap: 10 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  label: { fontFamily: fonts.medium, fontSize: 16, color: colors.black },
  value: {
    minHeight: 29,
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  motto: {
    alignSelf: "center",
    minHeight: 45,
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: colors.blue,
  },
  choices: { flexDirection: "row", flexWrap: "wrap", rowGap: 20 },
  choice: { width: "50%", alignItems: "center", gap: 10 },
  circle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.circle,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceText: { textAlign: "center" },
});
