import { StyleSheet } from "react-native";

// Colours and text sizes from the Figma styles (Nora_v1).

export const colors = {
  lavender: "#DBD5F6",
  turquoise: "#2B8AA3",
  orange: "#E68940",
  lightOrange: "#FCBA71",
  blue: "#72A0CF",
  paleBlue: "#B3CCE5",
  darkBlue: "#274C72",
  card: "#FEF3E6",
  historyCard: "#FBEDE2",
  peach: "#F7DAC4",
  brown: "#513016",
  midBrown: "#8A5226",
  /** Dates and times on the cards: a little darker than midBrown, so they are easier to read. */
  dateBrown: "#6B3C18",
  rangeBar: "#838094",
  circle: "#D9D9D9",
  rangeText: "#FBFBFE",
  overviewButton: "#BDDBE2",
  percentButton: "#C5C0DD",
  white: "#FFFFFF",
  black: "#000000",
  dot: { green: "#2ECC71", yellow: "#FACC15", red: "#DC2626" },
} as const;

export const fonts = {
  light: "Inter_300Light",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semiBold: "Inter_600SemiBold",
  title: "IrishGrover_400Regular",
} as const;

export const text = StyleSheet.create({
  h1: { fontFamily: fonts.regular, fontSize: 32, color: colors.black },
  h2: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.black },
  headline: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.brown },
  body: { fontFamily: fonts.regular, fontSize: 16, color: colors.black },
  message: { fontFamily: fonts.regular, fontSize: 15, color: colors.brown },
  tip: { fontFamily: fonts.regular, fontSize: 14, color: colors.brown },
  small: { fontFamily: fonts.regular, fontSize: 13, color: colors.black },
  caption: { fontFamily: fonts.regular, fontSize: 12, color: colors.midBrown },
});

/** Side margin of the screens in the Figma. */
export const MARGIN = 16;
