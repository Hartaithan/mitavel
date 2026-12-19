import type { LucideIcon } from "lucide-react-native";

export interface PortfolioLifecycleCounts {
  readonly active: number;
  readonly planned: number;
  readonly matured: number;
}

export type CardBadgeVariant = "primary" | "warning" | "positive" | "secondary";

export interface IdentityIconConfig {
  readonly icon: LucideIcon;
  readonly containerClassName: string;
  readonly iconClassName: string;
}
