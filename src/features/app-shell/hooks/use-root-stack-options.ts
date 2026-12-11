import { useThemeColor } from "@/hooks/use-theme-color";

const useRootStackOptions = () => {
  const backgroundColor = useThemeColor("--color-background");
  return {
    headerShown: false,
    contentStyle: { backgroundColor },
  };
};

export { useRootStackOptions };
