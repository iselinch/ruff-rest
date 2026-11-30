import { Text } from "react-native";

import { text } from "../theme";
import type { Source } from "../types";

/** So that made-up numbers are not mistaken for measurements. */
export function SampleCaption({ source }: { source: Source }) {
  return source === "sample" ? <Text style={text.caption}>Sample data</Text> : null;
}
