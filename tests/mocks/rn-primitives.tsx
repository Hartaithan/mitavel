import * as React from "react";
import { Pressable, Text, View } from "react-native";

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

const MockSlot = ({ children }: MockChildrenProps) => children;

export const createSlotMock = () => ({
  Slot: MockSlot,
});

interface MockAlertDialogContext {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

type AlertDialogContextValue = MockAlertDialogContext | null;

const AlertDialogContext = React.createContext<AlertDialogContextValue>(null);

const useAlertDialogRootContext = (): MockAlertDialogContext => {
  const value = React.useContext(AlertDialogContext);
  if (!value) throw new Error("Missing AlertDialogContext");
  return value;
};

interface MockAlertDialogRootProps {
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

const MockAlertDialogRoot = ({
  open = false,
  onOpenChange,
  children,
}: MockAlertDialogRootProps) => (
  <AlertDialogContext.Provider
    value={{
      open,
      onOpenChange: (nextOpen) => onOpenChange?.(nextOpen),
    }}
  >
    {children}
  </AlertDialogContext.Provider>
);

const MockAlertDialogPortal = ({ children }: MockChildrenProps) => (
  <>{children}</>
);

const MockAlertDialogOverlay = ({ children }: MockChildrenProps) => (
  <View>{children}</View>
);

const MockAlertDialogContent = ({ children }: MockChildrenProps) => (
  <View>{children}</View>
);

interface MockAlertDialogPressProps {
  readonly onPress?: (event: unknown) => void;
  readonly disabled?: boolean;
  readonly children?: React.ReactNode;
}

const MockAlertDialogDismissButton = ({
  onPress,
  disabled,
  children,
  ...props
}: MockAlertDialogPressProps) => {
  const { onOpenChange } = useAlertDialogRootContext();
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={(ev: unknown) => {
        if (disabled) return;
        onOpenChange(false);
        onPress?.(ev);
      }}
      {...props}
    >
      {children}
    </Pressable>
  );
};

const MockAlertDialogTrigger = (props: Record<string, unknown>) => (
  <Pressable {...props} />
);

const MockAlertDialogTitle = (props: Record<string, unknown>) => (
  <Text role="heading" {...props} />
);

const MockAlertDialogDescription = (props: Record<string, unknown>) => (
  <Text {...props} />
);

export const createAlertDialogMock = () => ({
  Root: MockAlertDialogRoot,
  Trigger: MockAlertDialogTrigger,
  Portal: MockAlertDialogPortal,
  Overlay: MockAlertDialogOverlay,
  Content: MockAlertDialogContent,
  Action: MockAlertDialogDismissButton,
  Cancel: MockAlertDialogDismissButton,
  Title: MockAlertDialogTitle,
  Description: MockAlertDialogDescription,
  useRootContext: useAlertDialogRootContext,
});

interface MockToggleGroupContext {
  readonly value?: string;
  readonly disabled?: boolean;
  readonly onValueChange?: (val: string) => void;
}

const ToggleGroupContext = React.createContext<MockToggleGroupContext>({});

const useToggleGroupRootContext = (): MockToggleGroupContext =>
  React.useContext(ToggleGroupContext);

interface MockToggleGroupRootProps extends MockToggleGroupContext {
  readonly children?: React.ReactNode;
}

const MockToggleGroupRoot = ({
  value,
  disabled,
  onValueChange,
  children,
}: MockToggleGroupRootProps) => (
  <ToggleGroupContext.Provider value={{ value, disabled, onValueChange }}>
    <View>{children}</View>
  </ToggleGroupContext.Provider>
);

interface MockToggleGroupItemProps {
  readonly value: string;
  readonly disabled?: boolean;
  readonly children?: React.ReactNode;
}

const MockToggleGroupItem = ({
  value,
  disabled,
  children,
}: MockToggleGroupItemProps) => {
  const ctx = React.useContext(ToggleGroupContext);
  const isDisabled = Boolean(disabled || ctx.disabled);

  return (
    <Pressable
      role="button"
      disabled={isDisabled}
      onPress={() => {
        if (isDisabled) return;
        ctx.onValueChange?.(value);
      }}
    >
      {children}
    </Pressable>
  );
};

type MockToggleRootValue = string | readonly string[] | undefined;

const getIsToggleItemSelected = (
  rootValue: MockToggleRootValue,
  itemValue: string,
): boolean => {
  if (Array.isArray(rootValue)) return rootValue.includes(itemValue);
  return rootValue === itemValue;
};

export const createToggleGroupMock = () => ({
  Root: MockToggleGroupRoot,
  Item: MockToggleGroupItem,
  useRootContext: useToggleGroupRootContext,
  utils: {
    getIsSelected: getIsToggleItemSelected,
  },
});

interface MockCollapsibleRootProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

const MockCollapsibleRoot = ({ children }: MockCollapsibleRootProps) => (
  <View>{children}</View>
);

const MockCollapsibleTrigger = ({ children }: MockChildrenProps) => (
  <View>{children}</View>
);

const MockCollapsibleContent = ({ children }: MockChildrenProps) => (
  <View>{children}</View>
);

export const createCollapsibleMock = () => ({
  Root: MockCollapsibleRoot,
  Trigger: MockCollapsibleTrigger,
  Content: MockCollapsibleContent,
});
