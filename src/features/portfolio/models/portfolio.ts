import type { PortfolioInstrumentRow } from "@/database/models/repository";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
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

export interface PortfolioModalClosedState {
  readonly kind: "closed";
}

export interface PortfolioModalCreateState {
  readonly kind: "create";
}

export interface PortfolioModalEditState {
  readonly kind: "edit";
  readonly instrumentId: InstrumentId;
}

export interface PortfolioModalOverrideState {
  readonly kind: "override";
  readonly instrumentId: InstrumentId;
}

export type PortfolioModalState =
  | PortfolioModalClosedState
  | PortfolioModalCreateState
  | PortfolioModalEditState
  | PortfolioModalOverrideState;

export interface VisibleInstrumentItem {
  readonly row: PortfolioInstrumentRow;
  readonly instrument: ProjectionInstrument;
}

export type CashFlowDraftStatus = "new" | "edited";
