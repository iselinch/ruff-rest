import { type Href, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { getDog } from "@/api";
import { Icon } from "@/components/Icon";
import { ProfileForm } from "@/components/ProfileForm";
import { SampleCaption } from "@/components/SampleCaption";
import { Screen } from "@/components/Screen";
import { colors, fonts, text } from "@/theme";
import type { Dog } from "@/types";
import { useLoaded } from "@/useLoaded";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/**
 * The four round buttons open the part of the app where that kind of update is shown. Push is not on the
 * phone in the prototype, so they lead to the screens instead of turning notifications on or off.
 */
export default function Profile() {
  const router = useRouter();
  const loaded = useLoaded(getDog);
  const [saved, setSaved] = useState<Dog | null>(null);
  const [editing, setEditing] = useState(false);
  const dog = saved ?? loaded;
  return (
    <Screen title="Profile">
      {dog && (
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <View>
              <Text style={text.h2}>My information</Text>
              <SampleCaption source={dog.source} />
            </View>
            {!editing && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit my information"
                hitSlop={8}
                onPress={() => setEditing(true)}
                style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
              >
                <Icon name="pen" />
                <Text style={styles.editText}>Edit</Text>
              </Pressable>
            )}
          </View>
          {editing ? (
            <ProfileForm
              dog={dog}
              onCancel={() => setEditing(false)}
              onSaved={(next) => {
                setSaved(next);
                setEditing(false);
              }}
            />
          ) : (
            <>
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
              {dog.motto !== "" && (
                <View style={styles.motto}>
                  <Text style={text.body}>{dog.motto}</Text>
                </View>
              )}
            </>
          )}
        </View>
      )}
      <View style={styles.card}>
        <Text style={text.h2}>Notifications</Text>
        <View style={styles.choices}>
          <Choice
            label="Tips and tricks"
            hint="Opens Home with the tip"
            onPress={() => router.navigate("/home")}
          >
            <Icon name="icontips" width={100} />
          </Choice>
          <Choice
            label="Daily updates"
            hint="Opens today's training"
            onPress={() => router.navigate("/training")}
          >
            <Icon name="daily" />
          </Choice>
          <Choice
            label="Weekly summaries"
            hint="Opens the last week of training"
            onPress={() => router.navigate("/training?range=1w" as Href)}
          >
            <Icon name="weekly" />
          </Choice>
          <Choice
            label="Breakthroughs"
            hint="Opens the personal bests"
            onPress={() => router.navigate("/breakthroughs")}
          >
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

interface ChoiceProps {
  label: string;
  hint: string;
  onPress: () => void;
  children: ReactNode;
}

function Choice({ label, hint, onPress, children }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
    >
      <View style={styles.circle}>{children}</View>
      <Text style={[text.body, styles.choiceText]}>{label}</Text>
    </Pressable>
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
  pressed: { opacity: 0.7 },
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
