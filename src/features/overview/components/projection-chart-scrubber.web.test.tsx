/// <reference types="node" />
import { ProjectionChartScrubber } from "@/features/overview/components/projection-chart-scrubber.web";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { readFileSync } from "fs";
import path from "path";
import { cwd } from "process";

type ScrubberStyleValue = string | number;

interface ScrubberInputProps {
  readonly type?: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly value?: number;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly style?: Readonly<Record<string, ScrubberStyleValue>>;
  readonly "aria-label"?: string;
  readonly "aria-valuetext"?: string;
  readonly "aria-describedby"?: string;
  readonly onChange?: (event: unknown) => void;
}

interface ScrubberInputElement {
  readonly type: string;
  readonly props: ScrubberInputProps;
}

const getRangeInput = (): ScrubberInputElement => {
  const wrap = screen.getByTestId("projection-chart-scrubber");
  const child = wrap.children[0];
  if (!child || typeof child === "string") {
    throw new Error("Expected range input child inside scrubber wrapper");
  }
  return child as unknown as ScrubberInputElement;
};

describe("ProjectionChartScrubber (web)", () => {
  it("renders range input with bounds, aria attributes, thumb width variable, and classes", async () => {
    const { rerender } = await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={320}
        inset={10}
        onIndexChange={jest.fn()}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
        describedById="chart-summary-id"
      />,
    );

    const wrap = screen.getByTestId("projection-chart-scrubber");
    expect(String(wrap.props.className)).toContain(
      "mitavel-chart-scrubber-wrap",
    );

    const input = getRangeInput();
    expect(input.type).toBe("input");
    expect(input.props.type).toBe("range");
    expect(input.props.min).toBe(0);
    expect(input.props.max).toBe(4);
    expect(input.props.step).toBe(1);
    expect(input.props.value).toBe(2);
    expect(input.props.disabled).toBe(false);
    expect(input.props["aria-label"]).toBe("Forecast scrubber");
    expect(input.props["aria-valuetext"]).toBe("Mar 2026: $12,000");
    expect(input.props["aria-describedby"]).toBe("chart-summary-id");
    expect(input.props.style?.["--scrubber-thumb-width"]).toBe("20px");
    expect(String(input.props.className)).toContain("mitavel-chart-scrubber");

    await rerender(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={320}
        inset={10}
        onIndexChange={jest.fn()}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
      />,
    );

    expect(getRangeInput().props["aria-describedby"]).toBeUndefined();
  });

  it("emits valid index changes, clamps out-of-range values, and skips unchanged index", async () => {
    const onIndexChange = jest.fn();

    await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={320}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
      />,
    );

    const input = getRangeInput();
    await fireEvent(input as never, "change", {
      currentTarget: { value: "3" },
    });
    await fireEvent(input as never, "change", {
      currentTarget: { value: "-3" },
    });
    await fireEvent(input as never, "change", {
      currentTarget: { value: "99" },
    });
    await fireEvent(input as never, "change", {
      currentTarget: { value: "2" },
    });

    expect(onIndexChange.mock.calls).toEqual([[3], [0], [4]]);
  });

  it("is a no-op on change when pointCount <= 1", async () => {
    const onIndexChange = jest.fn();

    await render(
      <ProjectionChartScrubber
        pointCount={1}
        activeIndex={0}
        plotWidth={320}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Jan 2026: $10,000"
      />,
    );

    const input = getRangeInput();
    expect(input.props.min).toBe(0);
    expect(input.props.max).toBe(0);
    expect(input.props.value).toBe(0);
    expect(input.props.disabled).toBe(true);
    expect(String(input.props.className)).toContain("disabled:cursor-default");

    await fireEvent(input as never, "change", {
      currentTarget: { value: "1" },
    });
    await fireEvent(input as never, "change", {
      target: { value: "0" },
    });

    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("defines web thumb width and focus-visible ring styles in src/global.css", () => {
    const globalCssPath = path.resolve(cwd(), "src/global.css");
    const globalCss = readFileSync(globalCssPath, "utf8");

    expect(globalCss).toMatch(
      /\.mitavel-chart-scrubber::-webkit-slider-thumb[\s\S]*?width:\s*var\(--scrubber-thumb-width,\s*20px\)\s*;/,
    );
    expect(globalCss).toMatch(
      /\.mitavel-chart-scrubber::-moz-range-thumb[\s\S]*?width:\s*var\(--scrubber-thumb-width,\s*20px\)\s*;/,
    );
    expect(globalCss).toMatch(
      /\.mitavel-chart-scrubber-wrap:has\(\.mitavel-chart-scrubber:focus-visible\)[\s\S]*?outline:\s*2px\s+solid\s+var\(--token-ring\)\s*;/,
    );
  });
});
