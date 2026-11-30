import { SvgXml } from "react-native-svg";

import { icons, type IconName } from "../icons";

interface Props {
  name: IconName;
  /** Defaults to the size in the Figma. */
  width?: number;
}

/** Decorative: the text or button around it says what it means. */
export function Icon({ name, width }: Props) {
  const icon = icons[name];
  const w = width ?? icon.width;
  return <SvgXml xml={icon.xml} width={w} height={(w * icon.height) / icon.width} />;
}
