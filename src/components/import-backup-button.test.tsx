import { ImportBackupButton } from "@/components/import-backup-button";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { fireEvent, render, screen } from "@testing-library/react-native";

const mockToastInfo = jest.fn();

jest.mock("@/ui/toast", () => ({
  toast: {
    info: (...args: unknown[]) => mockToastInfo(...args),
  },
}));

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../tests/mocks/uniwind")>(
      "../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("lucide-react-native", () => ({
  Upload: () => null,
}));

const COMING_SOON_MESSAGE =
  "JSON backup import is coming soon with backup settings.";

describe("ImportBackupButton", () => {
  beforeEach(() => {
    mockToastInfo.mockClear();
    useSettingsStore.getState().setLocale("en");
  });

  it("renders the English label and emits the coming-soon info toast on press", async () => {
    const en = getI18n("en");

    await render(<ImportBackupButton />);

    const button = screen.getByRole("button", {
      name: en.t("backup.importButton"),
    });
    await fireEvent.press(button);

    expect(mockToastInfo).toHaveBeenCalledTimes(1);
    expect(mockToastInfo).toHaveBeenCalledWith(COMING_SOON_MESSAGE);
  });

  it("renders the Russian label and emits the temporary English info toast on press", async () => {
    useSettingsStore.getState().setLocale("ru");
    const ru = getI18n("ru");

    await render(<ImportBackupButton />);

    const button = screen.getByRole("button", {
      name: ru.t("backup.importButton"),
    });
    await fireEvent.press(button);

    expect(mockToastInfo).toHaveBeenCalledTimes(1);
    expect(mockToastInfo).toHaveBeenCalledWith(COMING_SOON_MESSAGE);
  });
});
