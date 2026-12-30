import { DraftStatusBadge } from "@/features/draft-controls/components/draft-status-badge";
import { useSettingsStore } from "@/store/settings";
import { render, screen } from "@testing-library/react-native";

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

describe("DraftStatusBadge", () => {
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
  });

  it("renders nothing for unchanged status", async () => {
    const { toJSON } = await render(<DraftStatusBadge status="unchanged" />);
    expect(toJSON()).toBeNull();
  });

  it("renders localized New and Edited badges in English", async () => {
    const { rerender } = await render(<DraftStatusBadge status="new" />);
    expect(screen.getByText("New")).toBeTruthy();

    await rerender(<DraftStatusBadge status="edited" />);
    expect(screen.getByText("Edited")).toBeTruthy();
  });

  it("renders localized New and Edited badges in Russian", async () => {
    useSettingsStore.getState().setLocale("ru");

    const { rerender } = await render(<DraftStatusBadge status="new" />);
    expect(screen.getByText("Новый")).toBeTruthy();

    await rerender(<DraftStatusBadge status="edited" />);
    expect(screen.getByText("Изменен")).toBeTruthy();
  });
});
