import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

/** For show only: there are no accounts, both buttons go to Home. */
export default function Start() {
  const router = useRouter();
  const enter = () => router.replace("/home");
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Ruff rest
      </Text>
      <Image
        accessibilityLabel="A dog asleep in its bed"
        source={require("../assets/figma/dog-sleeping.png")}
        resizeMode="contain"
        style={styles.dog}
      />
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={enter} style={styles.create}>
          <Text style={styles.createText}>Create account</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={enter} style={styles.signIn}>
          <Text style={styles.signInText}>Sign in</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.lavender,
    alignItems: "center",
    justifyContent: "space-evenly",
    paddingVertical: 60,
  },
  title: { fontFamily: fonts.title, fontSize: 40, color: colors.black },
  dog: { width: "90%", maxWidth: 420, aspectRatio: 353 / 246 },
  actions: { alignItems: "center", gap: 4, width: 274, maxWidth: "85%" },
  create: {
    width: "100%",
    minHeight: 58,
    borderRadius: 30,
    paddingHorizontal: 20,
    backgroundColor: colors.orange,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 4px 4px rgba(0, 0, 0, 0.2)",
  },
  createText: { fontFamily: fonts.regular, fontSize: 24, color: colors.black },
  signIn: { minHeight: 48, paddingHorizontal: 24, justifyContent: "center" },
  signInText: { fontFamily: fonts.regular, fontSize: 20, color: colors.black },
});
