import { BackHandler } from "react-native";

type BackHandlerSubscription = ReturnType<typeof BackHandler.addEventListener>;

interface MutableAndroidBackEntry {
  readonly invokeDismiss: () => void;
}

// module-level lifo stack of active overlay dismiss handlers sharing one BackHandler listener
const mutableAndroidBackStack: MutableAndroidBackEntry[] = [];
let mutableAndroidBackSubscription: BackHandlerSubscription | null = null;

// invoke only the topmost handler on hardware back press
const handleAndroidHardwareBackPress = (): boolean => {
  const topEntry = mutableAndroidBackStack[mutableAndroidBackStack.length - 1];
  if (!topEntry) return false;
  topEntry.invokeDismiss();
  return true;
};

const clearAndroidBackSubscription = (): void => {
  if (!mutableAndroidBackSubscription) return;
  mutableAndroidBackSubscription.remove();
  mutableAndroidBackSubscription = null;
};

// push a dismiss handler onto the lifo stack and return a cleanup removing that entry by identity
export const registerAndroidBackHandler = (
  onDismiss: () => void,
): (() => void) => {
  const entry: MutableAndroidBackEntry = { invokeDismiss: onDismiss };
  mutableAndroidBackStack.push(entry);
  if (!mutableAndroidBackSubscription) {
    mutableAndroidBackSubscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleAndroidHardwareBackPress,
    );
  }

  return () => {
    const index = mutableAndroidBackStack.indexOf(entry);
    if (index !== -1) mutableAndroidBackStack.splice(index, 1);
    if (mutableAndroidBackStack.length === 0) clearAndroidBackSubscription();
  };
};

// clear all stacked entries and detach the active BackHandler subscription
export const resetAndroidBackStack = (): void => {
  mutableAndroidBackStack.length = 0;
  clearAndroidBackSubscription();
};
