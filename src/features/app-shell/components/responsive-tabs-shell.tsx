import { AmbientGlow } from "@/features/app-shell/components/ambient-glow";
import { BottomNavigation } from "@/features/app-shell/components/bottom-navigation";
import { Sidebar } from "@/features/app-shell/components/sidebar";
import { APP_NAV_ITEMS } from "@/features/app-shell/constants/navigation";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { cn } from "@/utils/styles";
import { type Href } from "expo-router";
import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";
import { type FC } from "react";
import { View } from "react-native";
import { withUniwind } from "uniwind";

const StyledTabs = withUniwind(Tabs);
const StyledTabSlot = withUniwind(TabSlot);

const ResponsiveTabsShell: FC = () => {
  const { isDesktop } = useViewportLayout();
  return (
    <StyledTabs
      className={cn(
        "relative min-h-0 flex-1 overflow-hidden bg-background",
        isDesktop ? "flex-row" : "flex-col",
      )}
    >
      <AmbientGlow />
      {/* keep route triggers mounted at the root of Tabs across viewport resizes */}
      <TabList asChild>
        <View className="hidden">
          {APP_NAV_ITEMS.map((item) => (
            <TabTrigger key={item.id} name={item.id} href={item.href as Href} />
          ))}
        </View>
      </TabList>
      {isDesktop && <Sidebar />}
      <StyledTabSlot className="relative min-h-0! min-w-0 flex-1! overflow-hidden bg-transparent" />
      {!isDesktop && <BottomNavigation />}
    </StyledTabs>
  );
};

export { ResponsiveTabsShell };
