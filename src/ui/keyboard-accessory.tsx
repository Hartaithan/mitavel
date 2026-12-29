import { Button } from "@/ui/button";
import type { KeyboardAccessoryProps } from "@/ui/keyboard-accessory.shared";
import { Text } from "@/ui/text";
import { InputAccessoryView, Keyboard, Platform, View } from "react-native";

const dismissKeyboard = (): void => Keyboard.dismiss();

const KeyboardAccessory = ({ nativeID, doneLabel }: KeyboardAccessoryProps) => {
  if (Platform.OS !== "ios") return null;
  return (
    <InputAccessoryView nativeID={nativeID}>
      <View className="flex-row items-center justify-end border-t border-border bg-card px-3 py-1.5">
        <Button
          variant="ghost"
          size="sm"
          onPress={dismissKeyboard}
          className="min-h-9 px-3"
        >
          <Text className="font-sans-medium text-primary">{doneLabel}</Text>
        </Button>
      </View>
    </InputAccessoryView>
  );
};

export { KeyboardAccessory };
