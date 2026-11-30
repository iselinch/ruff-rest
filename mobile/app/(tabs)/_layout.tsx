import { TabList, TabSlot, Tabs, TabTrigger } from "expo-router/ui";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TabButton } from "@/components/TabButton";
import { colors } from "@/theme";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot />
      <TabList style={[styles.bar, { paddingBottom: bottom }]}>
        <TabTrigger name="home" href="/home" asChild>
          <TabButton icon="home" label="Home" />
        </TabTrigger>
        <TabTrigger name="training" href="/training" asChild>
          <TabButton icon="training" label="Training" />
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton icon="profile" label="Profile" />
        </TabTrigger>
        <TabTrigger name="tips" href="/tips" asChild>
          <TabButton icon="tips" label="Tips" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    backgroundColor: colors.lightOrange,
  },
});
