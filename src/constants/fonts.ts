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

export const APP_FONT_TOKENS: readonly AppFontToken[] = [
  {
    cssVar: "--font-sans",
    face: "Inter_400Regular",
    asset: Inter_400Regular,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-medium",
    face: "Inter_500Medium",
    asset: Inter_500Medium,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-semibold",
    face: "Inter_600SemiBold",
    asset: Inter_600SemiBold,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-sans-bold",
    face: "Inter_700Bold",
    asset: Inter_700Bold,
    webFallbackFaces: [],
  },
  {
    cssVar: "--font-figure",
    face: "SpaceGrotesk_700Bold",
    asset: SpaceGrotesk_700Bold,
    webFallbackFaces: ["Inter_700Bold"],
  },
];

export const APP_FONTS: Readonly<Record<string, number>> = Object.fromEntries(
  APP_FONT_TOKENS.map((token) => [token.face, token.asset]),
);
