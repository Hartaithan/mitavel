import * as React from "react";
import { Pressable, Text, View } from "react-native";

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

interface MockCollapsibleContext {
  readonly open: boolean;
  readonly toggle: () => void;
}

const CollapsibleContext = React.createContext<MockCollapsibleContext>({
  open: false,
  toggle: () => {},
});

interface MockCollapsibleProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

const MockCollapsible = ({
  open,
  onOpenChange,
  children,
}: MockCollapsibleProps) => (
  <CollapsibleContext.Provider
    value={{ open, toggle: () => onOpenChange(!open) }}
  >
    <View>{children}</View>
  </CollapsibleContext.Provider>
);

const MockCollapsibleTrigger = ({ children }: MockChildrenProps) => {
  const { toggle } = React.useContext(CollapsibleContext);
  return <Pressable onPress={toggle}>{children}</Pressable>;
};

const MockCollapsibleContent = ({ children }: MockChildrenProps) => {
  const { open } = React.useContext(CollapsibleContext);
  return open ? <View>{children}</View> : null;
};

export const createCollapsibleMock = () => ({
  Collapsible: MockCollapsible,
  CollapsibleTrigger: MockCollapsibleTrigger,
  CollapsibleContent: MockCollapsibleContent,
});

interface MockSwitchProps {
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}

const MockSwitch = ({ checked, onCheckedChange }: MockSwitchProps) => (
  <Pressable
    accessibilityRole="switch"
    accessibilityState={{ checked }}
    onPress={() => onCheckedChange(!checked)}
  />
);

export const createSwitchMock = () => ({
  Switch: MockSwitch,
});

interface MockSelectOptionItem {
  readonly value: string;
  readonly label?: string;
  readonly labelKey?: string;
}

interface MockSelectOptions {
  readonly items: readonly MockSelectOptionItem[];
}

interface MockFieldError {
  readonly key: string;
}

interface MockSelectFieldProps {
  readonly label: string;
  readonly options: MockSelectOptions;
  readonly onValueChange: (val: string) => void;
  readonly description?: string;
  readonly error?: MockFieldError;
}

const MockFormSelectField = ({
  label,
  options,
  onValueChange,
  description,
  error,
}: MockSelectFieldProps) => (
  <View>
    <Text>{label}</Text>
    {options.items.map((item) => (
      <Pressable
        key={`${label}-${item.value}`}
        onPress={() => onValueChange(item.value)}
      >
        <Text>{item.label ?? item.labelKey}</Text>
      </Pressable>
    ))}
    {description !== undefined && <Text>{description}</Text>}
    {error !== undefined && <Text>{error.key}</Text>}
  </View>
);

export const createFormSelectFieldMock = () => ({
  FormSelectField: MockFormSelectField,
});

interface MockDateFieldProps {
  readonly label: string;
  readonly value: string;
  readonly disabled?: boolean;
  readonly description?: string;
  readonly error?: MockFieldError;
}

const MockFormDateField = ({
  label,
  value,
  disabled,
  description,
  error,
}: MockDateFieldProps) => (
  <View>
    <Text>{label}</Text>
    <Text>{value}</Text>
    {disabled && <Text>{`${label}:disabled`}</Text>}
    {description !== undefined && <Text>{description}</Text>}
    {error !== undefined && <Text>{error.key}</Text>}
  </View>
);

export const createFormDateFieldMock = () => ({
  FormDateField: MockFormDateField,
});
