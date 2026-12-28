import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";

interface AppFontToken {
  readonly cssVar: string;
  readonly face: string;
  readonly asset: number;
  readonly webFallbackFaces: readonly string[];
}

export const FONT_FACE = {
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansSemibold: "Inter_600SemiBold",
  sansBold: "Inter_700Bold",
  figure: "SpaceGrotesk_700Bold",
} as const;

export const APP_FONT_TOKENS: readonly AppFontToken[] = [
  {
    cssVar: "--font-sans",
    face: FONT_FACE.sans,
    asset: Inter_400Regular,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-medium",
    face: FONT_FACE.sansMedium,
    asset: Inter_500Medium,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-semibold",
    face: FONT_FACE.sansSemibold,
    asset: Inter_600SemiBold,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-bold",
    face: FONT_FACE.sansBold,
    asset: Inter_700Bold,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-figure",
    face: FONT_FACE.figure,
    asset: SpaceGrotesk_700Bold,
    webFallbackFaces: [FONT_FACE.sansBold],
  },
];

export const APP_FONTS: Readonly<Record<string, number>> = Object.fromEntries(
  APP_FONT_TOKENS.map((token) => [token.face, token.asset]),
);
