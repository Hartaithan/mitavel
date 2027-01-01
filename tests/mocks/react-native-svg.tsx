import * as React from "react";
import { View } from "react-native";

const createSvgElement = (name: string) => {
  const MockSvgNode = (props: Record<string, unknown>) =>
    React.createElement(View, {
      ...props,
      testID: (props.testID as string | undefined) ?? `svg-${name}`,
    });
  MockSvgNode.displayName = name;
  return MockSvgNode;
};

export const createReactNativeSvgMock = () => {
  const Svg = createSvgElement("Svg");
  return {
    __esModule: true,
    default: Svg,
    Svg,
    Circle: createSvgElement("Circle"),
    Defs: createSvgElement("Defs"),
    G: createSvgElement("G"),
    Line: createSvgElement("Line"),
    LinearGradient: createSvgElement("LinearGradient"),
    Mask: createSvgElement("Mask"),
    Path: createSvgElement("Path"),
    RadialGradient: createSvgElement("RadialGradient"),
    Rect: createSvgElement("Rect"),
    Stop: createSvgElement("Stop"),
  };
};
