import type { StyleProp, TextStyle, ViewStyle } from "react-native";

import { cn, mergeClassNames, mergeStyles } from "@/utils/styles";

describe("cn", () => {
  it("joins class names and skips falsy values", () => {
    expect(cn("flex-1", undefined, false, null, "items-center")).toBe(
      "flex-1 items-center",
    );
  });

  it("merges conflicting tailwind classes keeping the last one", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });
});

describe("mergeClassNames", () => {
  it("returns the base reference when overrides are undefined", () => {
    const base = {
      container: "flex-1 bg-black",
      label: "text-sm text-white",
    };

    expect(mergeClassNames(base)).toBe(base);
    expect(mergeClassNames(base, undefined)).toBe(base);
  });

  it("merges conflicting classes per key without mutating base", () => {
    const base = {
      container: "flex-1 px-2",
      label: "text-sm text-white",
    };

    const result = mergeClassNames(base, {
      container: "px-6",
    });

    expect(result).toEqual({
      container: "flex-1 px-6",
      label: "text-sm text-white",
    });
    expect(base.container).toBe("flex-1 px-2");
  });

  it("ignores undefined or empty overrides and adds new keys", () => {
    const base: {
      container: string;
      label: string;
      badge?: string;
    } = {
      container: "flex-1",
      label: "text-sm",
    };

    const result = mergeClassNames(base, {
      container: undefined,
      label: "",
      badge: "px-2 py-1",
    });

    expect(result).toEqual({
      container: "flex-1",
      label: "text-sm",
      badge: "px-2 py-1",
    });
  });
});

describe("mergeStyles", () => {
  it("returns the base reference when overrides are undefined", () => {
    const base: {
      container: StyleProp<ViewStyle>;
      label: StyleProp<TextStyle>;
    } = {
      container: { flex: 1 },
      label: { fontSize: 14 },
    };

    expect(mergeStyles(base)).toBe(base);
    expect(mergeStyles(base, undefined)).toBe(base);
  });

  it("flattens and merges styles with overrides taking precedence without mutating base", () => {
    const base: {
      container: StyleProp<ViewStyle>;
      label: StyleProp<TextStyle>;
    } = {
      container: { flex: 1, padding: 8 },
      label: { fontSize: 14 },
    };

    const result = mergeStyles(base, {
      container: [{ padding: 16 }, { marginTop: 4 }],
    });

    expect(result).toEqual({
      container: { flex: 1, padding: 16, marginTop: 4 },
      label: { fontSize: 14 },
    });
    expect(base.container).toEqual({ flex: 1, padding: 8 });
  });

  it("keeps base style on undefined override and assigns override when base key is missing", () => {
    const base: {
      container?: StyleProp<ViewStyle>;
      badge?: StyleProp<ViewStyle>;
    } = {
      container: { flex: 1 },
    };

    const result = mergeStyles(base, {
      container: undefined,
      badge: { borderRadius: 8 },
    });

    expect(result).toEqual({
      container: { flex: 1 },
      badge: { borderRadius: 8 },
    });
  });
});
