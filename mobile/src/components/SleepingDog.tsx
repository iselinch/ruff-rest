import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";

import { colors, fonts } from "../theme";

/** One slow breath in and out, like a dog at rest. */
const BREATH_MS = 3200;
/** How long one Z takes to float up and fade. */
const FLOAT_MS = 3600;
const LETTERS = [
  { char: "z", size: 22 },
  { char: "Z", size: 30 },
  { char: "z", size: 24 },
  { char: "Z", size: 34 },
];

/** The dog asleep in its bed, breathing slowly with Zs floating up. */
export function SleepingDog() {
  const reduceMotion = useReduceMotion();
  const breath = useLoop(BREATH_MS, 0, reduceMotion, true);
  return (
    <View style={styles.box}>
      <Animated.Image
        accessibilityLabel="A dog asleep in its bed"
        source={require("../../assets/figma/dog-sleeping.png")}
        resizeMode="contain"
        style={[
          styles.dog,
          {
            transform: [
              { scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) },
              { scaleX: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.012] }) },
            ],
          },
        ]}
      />
      <View
        style={styles.zs}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {LETTERS.map((letter, i) => (
          <FloatingZ
            key={i}
            {...letter}
            delay={(i * FLOAT_MS) / LETTERS.length}
            still={reduceMotion}
            restingSpot={i}
          />
        ))}
      </View>
    </View>
  );
}

interface FloatingZProps {
  char: string;
  size: number;
  delay: number;
  still: boolean;
  restingSpot: number;
}

function FloatingZ({ char, size, delay, still, restingSpot }: FloatingZProps) {
  const t = useLoop(FLOAT_MS, delay, still, false);
  // With reduced motion the letters stand still in a rising row instead.
  const style = still
    ? {
        opacity: 0.8,
        transform: [{ translateX: restingSpot * 16 }, { translateY: -restingSpot * 18 }],
      }
    : {
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.8, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 18, 34] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -80] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] }) },
        ],
      };
  return <Animated.Text style={[styles.z, { fontSize: size }, style]}>{char}</Animated.Text>;
}

/**
 * A value that runs from 0 to 1 over `ms`, again and again. `pingPong` runs it back to 0 too.
 * Stays at 0 when `still` is true.
 */
function useLoop(ms: number, delay: number, still: boolean, pingPong: boolean) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      value.setValue(0);
      return;
    }
    const easing = Easing.inOut(Easing.sin);
    const steps = pingPong
      ? [
          Animated.timing(value, { toValue: 1, duration: ms / 2, easing, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: ms / 2, easing, useNativeDriver: true }),
        ]
      : [
          Animated.timing(value, {
            toValue: 1,
            duration: ms,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
        ];
    const loop = Animated.loop(Animated.sequence(steps));
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [value, ms, delay, still, pingPong]);
  return value;
}

/** Follows the phone's "reduce motion" setting. */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled())
      .then((on) => alive && setReduce(on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return reduce;
}

const styles = StyleSheet.create({
  box: { width: "90%", maxWidth: 420, aspectRatio: 353 / 246 },
  // Breathing grows the dog from the bed upwards, not from the middle.
  dog: { width: "100%", height: "100%", transformOrigin: "bottom" },
  // Just above the dog's head.
  zs: { position: "absolute", left: "38%", top: "20%" },
  z: { position: "absolute", left: 0, top: 0, fontFamily: fonts.title, color: colors.darkBlue },
});
