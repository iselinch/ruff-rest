import { Image, StyleSheet } from "react-native";

export function PlayingDog() {
  return <Image source={require("../../assets/figma/dog-playing.png")} style={styles.dog} />;
}

const styles = StyleSheet.create({
  dog: { position: "absolute", right: 22, top: 0, width: 122, height: 118, zIndex: 1 },
});
