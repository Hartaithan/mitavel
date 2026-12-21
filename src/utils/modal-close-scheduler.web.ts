// defer parent modal close by one frame so radix alert-dialog releases its layer first
export const scheduleAfterDialogClose = (callback: () => void): void => {
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => callback());
    return;
  }
  callback();
};
