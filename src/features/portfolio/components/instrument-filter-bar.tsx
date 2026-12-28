import type {
  FilterCountsReadModel,
  PortfolioFilterKey,
} from "@/database/models/repository";
import { getFormControlClassName } from "@/features/form/utils/field-styles";
import { useT } from "@/i18n/hooks";
import { FilterChips, FilterChipsItem } from "@/ui/filter-chips";
import { Icon } from "@/ui/icon";
import { Input } from "@/ui/input";
import { Text } from "@/ui/text";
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

const PORTFOLIO_FILTER_KEYS: ReadonlySet<string> = new Set(
  FILTER_OPTIONS.map((option) => option.key),
);

const isPortfolioFilterKey = (value: string): value is PortfolioFilterKey =>
  PORTFOLIO_FILTER_KEYS.has(value);

interface InstrumentFilterBarProps {
  readonly filter: PortfolioFilterKey;
  readonly onFilterChange: (filter: PortfolioFilterKey) => void;
  readonly counts: FilterCountsReadModel;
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

  const handleFilterChange = (nextValue: string): void => {
    if (isPortfolioFilterKey(nextValue)) onFilterChange(nextValue);
  };

  return (
    <View className="mb-3 flex-row flex-wrap items-center justify-between gap-3">
      <FilterChips
        value={filter}
        onValueChange={handleFilterChange}
        className="min-w-0 shrink"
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

      <View
        testID="portfolio-search-wrapper"
        className="relative w-full min-w-0 md:max-w-72 md:min-w-60 md:flex-1"
      >
        <View
          pointerEvents="none"
          className="pointer-events-none absolute top-0 bottom-0 left-3 z-10 justify-center"
        >
          <Icon as={Search} size={15} className="text-muted-foreground" />
        </View>
        <Input
          testID="portfolio-search-input"
          className={getFormControlClassName(
            false,
            "h-11 pr-9 pl-9 font-sans text-base lg:h-10 lg:text-sm",
          )}
          placeholder={t("portfolio.filters.searchPlaceholder")}
          value={searchQuery}
          onChangeText={onSearchQueryChange}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={t("portfolio.filters.searchLabel")}
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => onSearchQueryChange("")}
            accessibilityRole="button"
            accessibilityLabel={t("portfolio.filters.clearFilters")}
            hitSlop={6}
            className="absolute top-0 right-1 bottom-0 z-10 min-w-9 items-center justify-center rounded-full web:cursor-pointer web:hover:bg-secondary/60"
          >
            <Icon as={X} className="size-3.5 text-muted-foreground" />
          </Pressable>
        )}
      </View>
    </View>
  );
};
