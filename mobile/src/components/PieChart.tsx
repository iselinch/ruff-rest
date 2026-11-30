import { View } from "react-native";
import Svg, { G, Path, Text as SvgText } from "react-native-svg";

import { percent } from "../format";
import { pieSlice, sliceMiddle } from "../geometry";
import { colors, fonts } from "../theme";

const R = 70;
/** Where the calm slice starts, as in the Figma. */
const TURN = -0.14;

/** Nothing is drawn when there is no data to divide. */
export function PieChart({ calmShare }: { calmShare: number | null }) {
  if (calmShare === null) return null;
  const p = percent(calmShare);
  const split = TURN + calmShare;
  const slices = [
    { key: "calm", from: TURN, to: split, color: colors.blue, label: p.calm },
    { key: "restless", from: split, to: TURN + 1, color: colors.orange, label: p.restless },
  ];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Calm ${p.calm} percent, restless ${p.restless} percent`}
    >
      <Svg width={150} height={150} viewBox="-75 -75 150 150">
        {slices.map(({ key, from, to, color, label }) => {
          const path = pieSlice(from, to, R);
          if (!path) return null;
          const whole = to - from >= 1;
          const shift = whole ? { x: 0, y: 0 } : sliceMiddle(from, to, 3);
          const at = whole ? { x: 0, y: 0 } : sliceMiddle(from, to, R * 0.55);
          return (
            <G key={key} transform={`translate(${shift.x} ${shift.y})`}>
              <Path d={path} fill={color} stroke={colors.black} strokeWidth={1} />
              {to - from >= 0.1 && (
                <SvgText
                  x={at.x}
                  y={at.y + 6}
                  textAnchor="middle"
                  fontFamily={fonts.regular}
                  fontSize={16}
                  fill={colors.black}
                >
                  {`${label}%`}
                </SvgText>
              )}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
