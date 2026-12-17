import type {
  InstrumentFilterCounts,
  PortfolioFilterKey,
} from "@/features/portfolio/models/portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import { FilterChips, FilterChipsItem } from "@/ui/filter-chips";
import { Icon } from "@/ui/icon";
import { Input } from "@/ui/input";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { Search, X } from "lucide-react-native";
import type { FC } from "react";
import { Pressable, View } from "react-native";

type PortfolioFilterLabelKey =
  | "portfolio.filters.all"
  | "portfolio.filters.deposits"
  | "portfolio.filters.savings"
  | "portfolio.filters.planned";

interface FilterOptionConfig {
  readonly key: PortfolioFilterKey;
  readonly labelKey: PortfolioFilterLabelKey;
}

const FILTER_OPTIONS: readonly FilterOptionConfig[] = [
  { key: "all", labelKey: "portfolio.filters.all" },
  { key: "deposits", labelKey: "portfolio.filters.deposits" },
  { key: "savings", labelKey: "portfolio.filters.savings" },
  { key: "planned", labelKey: "portfolio.filters.planned" },
];

const isPortfolioFilterKey = (value: string): value is PortfolioFilterKey =>
  FILTER_OPTIONS.some((option) => option.key === value);

export interface InstrumentFilterBarProps {
  readonly filter: PortfolioFilterKey;
  readonly onFilterChange: (filter: PortfolioFilterKey) => void;
  readonly counts: InstrumentFilterCounts;
  readonly searchQuery: string;
  readonly onSearchQueryChange: (query: string) => void;
}

export const InstrumentFilterBar: FC<InstrumentFilterBarProps> = ({
  filter,
  onFilterChange,
  counts,
  searchQuery,
  onSearchQueryChange,
}) => {
  const t = useT();
  const { isMobile } = useViewportLayout();

  const handleFilterChange = (nextValue: string): void => {
    if (isPortfolioFilterKey(nextValue)) onFilterChange(nextValue);
  };

  return (
    <View
      className={cn(
        "gap-3",
        isMobile ? "flex-col" : "flex-row items-center justify-between",
      )}
    >
      <FilterChips
        value={filter}
        onValueChange={handleFilterChange}
        className={isMobile ? undefined : "min-w-0 flex-1"}
      >
        {FILTER_OPTIONS.map((option) => (
          <FilterChipsItem key={option.key} value={option.key}>
            <Text className="tabular-nums">
              {t("portfolio.filters.withCount", {
                label: t(option.labelKey),
                count: counts[option.key],
              })}
            </Text>
          </FilterChipsItem>
        ))}
      </FilterChips>

      <View className={cn("relative", isMobile ? "w-full" : "w-64 shrink-0")}>
        <View
          pointerEvents="none"
          className="pointer-events-none absolute top-0 bottom-0 left-3 z-10 justify-center"
        >
          <Icon as={Search} className="size-4 text-muted-foreground" />
        </View>
        <Input
          className="h-10 rounded-xl border-border bg-surface-inset pr-9 pl-9 text-xs sm:h-9"
          placeholder={t("portfolio.filters.searchPlaceholder")}
          value={searchQuery}
          onChangeText={onSearchQueryChange}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={t("portfolio.filters.searchPlaceholder")}
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => onSearchQueryChange("")}
            accessibilityRole="button"
            accessibilityLabel={t("portfolio.filters.clearFilters")}
            hitSlop={6}
            className="absolute top-0 right-1 bottom-0 z-10 min-w-8 items-center justify-center"
          >
            <Icon as={X} className="size-3.5 text-muted-foreground" />
          </Pressable>
        )}
      </View>
    </View>
  );
};
