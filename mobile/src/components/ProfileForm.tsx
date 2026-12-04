import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";

import { ApiError, InvalidBirthday, saveDog } from "../api";
import { colors, fonts, text } from "../theme";
import type { Dog, DogInput, PhotoInput } from "../types";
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
  const [photo, setPhoto] = useState<(PhotoInput & { uri: string }) | null>(null);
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
      onSaved(await saveDog(input, photo ?? undefined));
    } catch (error) {
      setProblem(message(error));
      setSaving(false);
    }
  }

  async function pickPhoto() {
    setProblem(null);
    // The photo library does not need a permission prompt on Android 13+ or iOS 14+.
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.6,
      base64: true,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    if (!asset.base64) {
      setProblem("That photo could not be read. Try another one.");
      return;
    }
    const type = asset.mimeType === "image/png" ? "image/png" : "image/jpeg";
    setPhoto({ uri: asset.uri, base64: asset.base64, type });
  }

  const shown = photo?.uri ?? dog.photoUrl;
  return (
    <View style={styles.form}>
      <View style={styles.photoRow}>
        <Image
          accessibilityLabel={photo ? "The new photo" : `Photo of ${dog.name}`}
          source={shown ? { uri: shown } : require("../../assets/figma/puppy.png")}
          style={styles.photo}
        />
        <PillButton
          label={dog.photoUrl || photo ? "Change photo" : "Add a photo"}
          color={colors.paleBlue}
          onPress={saving ? () => {} : pickPhoto}
        />
      </View>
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
  if (error instanceof ApiError && error.body.code === "INVALID_PHOTO") {
    return "The details were saved, but the photo was not. Try a smaller photo.";
  }
  return "Can't reach the harness hub, so nothing was saved. Try again on the same Wi-Fi as the hub.";
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 20 },
  photo: { width: 106, height: 140, borderRadius: 5 },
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
