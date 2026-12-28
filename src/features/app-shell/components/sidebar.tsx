import { BrandMark } from "@/components/brand-mark";
import { NavItems } from "@/features/app-shell/components/nav-items";
import { type FC } from "react";
import { ScrollView, View } from "react-native";

const Sidebar: FC = () => (
  <View
    testID="desktop-sidebar"
    className="w-24 shrink-0 border-r border-border-subtle bg-transparent"
  >
    <ScrollView
      bounces={false}
      showsVerticalScrollIndicator={false}
      contentContainerClassName="items-center px-2 py-6"
    >
      <BrandMark className="mb-9" />
      <NavItems variant="sidebar" className="w-full gap-1.5" />
    </ScrollView>
  </View>
);

export { Sidebar };
