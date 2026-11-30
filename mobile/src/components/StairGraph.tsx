import { View } from "react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import { shortDuration } from "../format";
import { axisTicks, stairStrokes, type Box } from "../geometry";
import { colors, fonts } from "../theme";
import type { Segment } from "../types";

const WIDTH = 324;
const HEIGHT = 210;
const BOX: Box = { left: 12, width: 296, top: 34, bottom: 168 };
/** Half the widest time label, so that none is cut off at the sides. */
const EDGE = 30;
const PILL = { width: 50, height: 17 };

interface Props {
  segments: Segment[];
  start: number;
  end: number;
  settledAt: number | null;
  exactTimes: boolean;
}

export function StairGraph({ segments, start, end, settledAt, exactTimes }: Props) {
  const strokes = stairStrokes(segments, start, end, BOX);
  const x = (t: number) => BOX.left + ((t - start) / (end - start)) * BOX.width;
  const showSettled = exactTimes && settledAt !== null && settledAt >= start && settledAt < end;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Graph of the session. Flat is calm, climbing is restless."
      style={{ aspectRatio: WIDTH / HEIGHT }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {showSettled && (
          <Line
            x1={x(settledAt)}
            x2={x(settledAt)}
            y1={4}
            y2={BOX.bottom}
            stroke={colors.overviewButton}
            strokeWidth={3}
            strokeDasharray="5 5"
          />
        )}
        <Line
          x1={0}
          x2={WIDTH}
          y1={BOX.bottom + 5}
          y2={BOX.bottom + 5}
          stroke={colors.turquoise}
          strokeWidth={3}
        />
        {strokes.map((s, i) => (
          <Line
            key={i}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={s.state === "resting" ? colors.blue : colors.orange}
            strokeWidth={8}
          />
        ))}
        {/* Stretches without real times get no dots and no lengths. */}
        {(exactTimes ? strokes.slice(0, -1) : []).map((s, i) => (
          <Circle
            key={i}
            cx={s.x2}
            cy={s.y2}
            r={5.5}
            fill={colors.lightOrange}
            stroke={colors.white}
            strokeWidth={1.5}
          />
        ))}
        {strokes
          .filter((s) => exactTimes && s.state === "resting" && s.x2 - s.x1 >= 25)
          .map((s) => {
            const middle = (s.x1 + s.x2) / 2;
            return (
              <G key={s.x1}>
                <Rect
                  x={middle - PILL.width / 2}
                  y={s.y1 - 28}
                  width={PILL.width}
                  height={PILL.height}
                  rx={PILL.height / 2}
                  fill={colors.paleBlue}
                />
                <SvgText
                  x={middle}
                  y={s.y1 - 15}
                  textAnchor="middle"
                  fontFamily={fonts.regular}
                  fontSize={12}
                  fill={colors.darkBlue}
                >
                  {shortDuration(s.ms)}
                </SvgText>
              </G>
            );
          })}
        {axisTicks(start, end).map(({ t, label }) => (
          <SvgText
            key={t}
            x={Math.min(Math.max(x(t), EDGE), WIDTH - EDGE)}
            y={BOX.bottom + 30}
            textAnchor="middle"
            fontFamily={fonts.regular}
            fontSize={label.length > 5 ? 13 : 16}
            fill={colors.black}
          >
            {label}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}
