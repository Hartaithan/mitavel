import type {
  ReadModelMetrics,
  ReadModelStatus,
} from "@/features/read-model/models/status";
import { useReadModelStatusStore } from "@/features/read-model/store/status-store";

export const useReadModelStatus = (): ReadModelStatus =>
  useReadModelStatusStore((state) => state.status);

export const useReadModelError = (): Error | null =>
  useReadModelStatusStore((state) => state.error);

export const useReadModelMetrics = (): ReadModelMetrics =>
  useReadModelStatusStore((state) => state.metrics);
