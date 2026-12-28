import { Badge } from "@/ui/badge";
import {
  Banner,
  BannerAction,
  BannerActionButton,
  BannerContent,
  BannerDescription,
  BannerIcon,
  BannerTitle,
} from "@/ui/banner";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Text } from "@/ui/text";
import { createToastFacade, TOAST_ICONS } from "@/ui/toast.shared";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type * as React from "react";
import { Pressable } from "react-native";

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Info: () => null,
}));

describe("status primitives (Badge, Banner, EmptyState, Toast)", () => {
  it("renders Badge variants with distinct warning outline and reduced-motion classes", async () => {
    await render(
      <>
        <Badge variant="warning" testID="badge-warning">
          <Text>Planned</Text>
        </Badge>
        <Badge variant="negative" testID="badge-negative">
          <Text>Loss</Text>
        </Badge>
      </>,
    );

    const warning = screen.getByTestId("badge-warning");
    expect(String(warning.props.className)).toContain("border-warning/35");
    expect(String(warning.props.className)).toContain("bg-warning-muted");
    expect(String(warning.props.className)).toContain(
      "web:motion-reduce:transition-none",
    );
    expect(screen.getByText("Planned")).toBeTruthy();
    expect(screen.getByText("Loss")).toBeTruthy();
  });

  it("renders Banner with alert role for negative status, status role for warning, icon cue, and accessible action", async () => {
    const onRetry = jest.fn();

    await render(
      <>
        <Banner variant="negative" testID="banner-negative">
          <BannerIcon />
          <BannerContent>
            <BannerTitle>Read error</BannerTitle>
            <BannerDescription>Could not load portfolio.</BannerDescription>
          </BannerContent>
          <BannerAction>
            <BannerActionButton testID="banner-retry" onPress={onRetry}>
              <Text>Retry</Text>
            </BannerActionButton>
          </BannerAction>
        </Banner>
        <Banner variant="warning" testID="banner-warning">
          <BannerIcon />
          <BannerContent>
            <BannerTitle>Draft active</BannerTitle>
          </BannerContent>
          <BannerAction>
            <BannerActionButton
              testID="banner-save"
              emphasis="solid"
              onPress={() => {}}
            >
              <Text>Save baseline</Text>
            </BannerActionButton>
            <BannerActionButton
              testID="banner-disabled"
              disabled={true}
              onPress={onRetry}
            >
              <Text>Locked</Text>
            </BannerActionButton>
          </BannerAction>
        </Banner>
      </>,
    );

    expect(screen.getByTestId("banner-negative").props.role).toBe("alert");
    expect(screen.getByTestId("banner-warning").props.role).toBe("status");
    expect(
      String(screen.getByTestId("banner-retry").props.className),
    ).toContain("border-negative/35");
    expect(String(screen.getByTestId("banner-save").props.className)).toContain(
      "bg-chip-active",
    );
    expect(
      String(screen.getByTestId("banner-disabled").props.className),
    ).toContain("opacity-50");
    expect(screen.getByText("Read error")).toBeTruthy();
    expect(screen.getByText("Draft active")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("banner-disabled"));
    expect(onRetry).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders EmptyState with icon container, title, description, and recovery action", async () => {
    const onAdd = jest.fn();

    await render(
      <EmptyState testID="empty-state">
        <EmptyStateIcon testID="empty-icon">
          <Text>Icon</Text>
        </EmptyStateIcon>
        <EmptyStateTitle>No instruments yet</EmptyStateTitle>
        <EmptyStateDescription>
          Add your first deposit or savings account.
        </EmptyStateDescription>
        <EmptyStateActions>
          <Pressable role="button" onPress={onAdd}>
            <Text>Add instrument</Text>
          </Pressable>
        </EmptyStateActions>
      </EmptyState>,
    );

    expect(String(screen.getByTestId("empty-state").props.className)).toContain(
      "rounded-card",
    );
    expect(
      screen.getByTestId("empty-icon", { includeHiddenElements: true }).props[
        "aria-hidden"
      ],
    ).toBe(true);
    expect(screen.getByText("No instruments yet")).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Add instrument" }),
    );
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("provides non-color toast icons and forwards localized toast payloads", () => {
    const impl = Object.assign(jest.fn().mockReturnValue("id-0"), {
      success: jest.fn().mockReturnValue("id-1"),
      info: jest.fn().mockReturnValue("id-2"),
      warning: jest.fn().mockReturnValue("id-3"),
      error: jest.fn().mockReturnValue("id-4"),
      loading: jest.fn().mockReturnValue("id-5"),
      dismiss: jest.fn(),
    });
    const facade = createToastFacade(impl);

    expect(TOAST_ICONS.success).toBeTruthy();
    expect(TOAST_ICONS.info).toBeTruthy();
    expect(TOAST_ICONS.warning).toBeTruthy();
    expect(TOAST_ICONS.error).toBeTruthy();

    const onAction = jest.fn();
    facade.warning("Несохраненные изменения", {
      description: "Сохраните базовый план",
      action: { label: "Сохранить", onClick: onAction },
    });

    expect(impl.warning).toHaveBeenCalledWith(
      "Несохраненные изменения",
      expect.objectContaining({
        description: "Сохраните базовый план",
        action: expect.objectContaining({ label: "Сохранить" }),
      }),
    );
  });
});
