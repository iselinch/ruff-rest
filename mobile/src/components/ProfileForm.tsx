import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { ApiError, InvalidBirthday, saveDog } from "../api";
import { colors, fonts, text } from "../theme";
import type { Dog, DogInput } from "../types";
import { PillButton } from "./Buttons";

interface Props {
  dog: Dog;
  onSaved: (dog: Dog) => void;
  onCancel: () => void;
}

// Same limits as app/src/profile.js, so the owner cannot type more than the Pi takes.
const FIELDS: { key: keyof DogInput; label: string; max: number; hint?: string }[] = [
  { key: "name", label: "Name", max: 30, hint: "Used in messages, like “Marta was calm”" },
  { key: "fullName", label: "Full name", max: 60 },
  { key: "birthday", label: "Birthday", max: 10, hint: "DD.MM.YYYY" },
  { key: "breed", label: "Breed", max: 40 },
  { key: "motto", label: "Motto", max: 120 },
];

/** The "My information" card in edit mode. Saves to the Pi. */
export function ProfileForm({ dog, onSaved, onCancel }: Props) {
  const [input, setInput] = useState<DogInput>({
    name: dog.name,
    fullName: dog.fullName,
    birthday: dog.birthday,
    breed: dog.breed,
    motto: dog.motto,
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    if (input.name.trim() === "") {
      setProblem("Write a name for your dog.");
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      onSaved(await saveDog(input));
    } catch (error) {
      setProblem(message(error));
      setSaving(false);
    }
  }

  return (
    <View style={styles.form}>
      {FIELDS.map(({ key, label, max, hint }) => (
        <View key={key} style={styles.field}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            accessibilityLabel={label}
            value={input[key]}
            onChangeText={(value) => setInput((now) => ({ ...now, [key]: value }))}
            maxLength={max}
            placeholder={hint}
            placeholderTextColor={colors.midBrown}
            keyboardType={key === "birthday" ? "numbers-and-punctuation" : "default"}
            autoCapitalize={key === "birthday" ? "none" : key === "motto" ? "sentences" : "words"}
            multiline={key === "motto"}
            editable={!saving}
            style={styles.input}
          />
        </View>
      ))}
      {problem && (
        <Text accessibilityRole="alert" style={styles.problem}>
          {problem}
        </Text>
      )}
      <View style={styles.buttons}>
        <PillButton label="Cancel" color={colors.paleBlue} onPress={onCancel} />
        <PillButton
          label={saving ? "Saving…" : "Save"}
          color={colors.lightOrange}
          onPress={saving ? () => {} : save}
        />
      </View>
    </View>
  );
}

function message(error: unknown): string {
  if (error instanceof InvalidBirthday)
    return "Write the birthday as DD.MM.YYYY, for example 13.02.2026.";
  if (error instanceof ApiError && error.body.code === "INVALID_PROFILE") {
    if (error.body.field === "name") return "Write a name for your dog.";
    if (error.body.field === "birthday") return "The birthday cannot be in the future.";
    return "One of the fields is too long.";
  }
  return "Can't reach the harness hub, so nothing was saved. Try again on the same Wi-Fi as the hub.";
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  field: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 16, color: colors.black },
  input: {
    ...text.body,
    minHeight: 40,
    borderRadius: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.blue,
  },
  problem: { ...text.message, color: colors.brown },
  buttons: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
});
