import { Z_INDEX } from "@/constants/z-index";
import type * as React from "react";
import { Pressable, Text, View } from "react-native";

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

interface MockSheetModalProps {
  readonly onRequestClose?: () => void;
  readonly children?: React.ReactNode;
}

const MockSheetModal = ({ onRequestClose, children }: MockSheetModalProps) => (
  <View>
    <Pressable
      testID="sheet-request-close"
      onPress={() => onRequestClose?.()}
    />
    {children}
  </View>
);

const MockSheetView = ({ children }: MockChildrenProps) => (
  <View>{children}</View>
);

const MockSheetText = ({ children }: MockChildrenProps) => (
  <Text>{children}</Text>
);

const MockSheetModalClose = () => null;

export const createSheetModalMock = () => ({
  SheetModal: MockSheetModal,
  SheetModalContent: MockSheetView,
  SheetModalHeader: MockSheetView,
  SheetModalTitle: MockSheetText,
  SheetModalDescription: MockSheetText,
  SheetModalClose: MockSheetModalClose,
  SheetModalBody: MockSheetView,
  SheetModalFooter: MockSheetView,
});

type BottomSheetLayer = keyof typeof Z_INDEX;

interface MockBottomSheetSurfaceProps {
  readonly open: boolean;
  readonly children?: React.ReactNode;
}

const MockBottomSheetSurface = ({
  open,
  children,
}: MockBottomSheetSurfaceProps) => (open ? children : null);

const MockFragment = ({ children }: MockChildrenProps) => <>{children}</>;

export const createBottomSheetSurfaceMock = () => ({
  BottomSheetSurface: MockBottomSheetSurface,
  BOTTOM_SHEET_SURFACE_CLASS: "bottom-sheet-surface",
  SHEET_BACKDROP_CLASS: "absolute inset-0 bg-black/60",
  SHEET_BACKDROP_ENTERING: {},
  SHEET_BACKDROP_EXITING: {},
  getBottomSheetLayerZIndex: (layer: BottomSheetLayer) => Z_INDEX[layer],
  NativeOverlayWindow: MockFragment,
  NativeSheetContainer: MockFragment,
});
