import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import type { InstrumentFormModalHandle } from "@/features/instrument-editor/models/instrument-form";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useImperativeHandle, useState, type FC, type Ref } from "react";

interface ClosedModalState {
  readonly kind: "closed";
}

interface OpenModalState {
  readonly kind: "open";
  readonly instrument?: ProjectionInstrument;
}

type ModalState = ClosedModalState | OpenModalState;

interface InstrumentFormModalControllerProps {
  readonly ref?: Ref<InstrumentFormModalHandle>;
}

export const InstrumentFormModalController: FC<
  InstrumentFormModalControllerProps
> = ({ ref }) => {
  const [state, setState] = useState<ModalState>({ kind: "closed" });

  useImperativeHandle(ref, () => ({
    open: (instrument) => setState({ kind: "open", instrument }),
    close: () => setState({ kind: "closed" }),
  }));

  return (
    <InstrumentFormModal
      open={state.kind === "open"}
      instrument={state.kind === "open" ? state.instrument : undefined}
      onOpenChange={(open) => {
        if (!open) setState({ kind: "closed" });
      }}
    />
  );
};
