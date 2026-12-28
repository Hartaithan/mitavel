import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowDirection,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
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

export type CashFlowTargetIssueKind =
  | "missing_target"
  | "target_not_replenishable"
  | "withdrawal_not_allowed"
  | "target_matured";

export interface GetEligibleCashFlowTargetsParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly direction: CashFlowDirection;
  readonly calculationAnchorDate: CalendarDate;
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

export interface PortfolioModalCreateCashFlowState {
  readonly kind: "create_cash_flow";
}

export interface PortfolioModalEditCashFlowState {
  readonly kind: "edit_cash_flow";
  readonly ruleId: CashFlowRuleId;
}

export type PortfolioModalState =
  | PortfolioModalClosedState
  | PortfolioModalCreateState
  | PortfolioModalEditState
  | PortfolioModalOverrideState
  | PortfolioModalCreateCashFlowState
  | PortfolioModalEditCashFlowState;

export interface RolloverSourceInfo {
  readonly sourceName: string;
  readonly rolloverPrincipal: number;
}

export type CashFlowDraftStatus = "new" | "edited";
