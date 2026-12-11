import { BottomNavigation } from "@/features/app-shell/components/bottom-navigation";
import { Sidebar } from "@/features/app-shell/components/sidebar";
import { APP_NAV_ITEMS } from "@/features/app-shell/constants/navigation";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { cn } from "@/utils/styles";
import { type Href } from "expo-router";
import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";
import { type FC } from "react";
import { View } from "react-native";

const ResponsiveTabsShell: FC = () => {
  const { isDesktop } = useViewportLayout();
  return (
    <Tabs>
      {/* keep route triggers mounted at the root of Tabs across viewport resizes */}
      <TabList style={{ display: "none" }}>
        {APP_NAV_ITEMS.map((item) => (
          <TabTrigger key={item.id} name={item.id} href={item.href as Href} />
        ))}
      </TabList>
      <View
        className={cn(
          "flex-1 bg-background",
          isDesktop ? "flex-row" : "flex-col",
        )}
      >
        {isDesktop ? <Sidebar /> : null}
        <View className="relative min-w-0 flex-1">
          <TabSlot />
        </View>
        {!isDesktop ? <BottomNavigation /> : null}
      </View>
    </Tabs>
  );
};

export { ResponsiveTabsShell };
