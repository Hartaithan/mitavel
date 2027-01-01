import { getI18n } from "@/i18n/i18n";
import type { I18n } from "@/i18n/models/i18n";
import { useSettingsStore } from "@/store/settings";

import "@/i18n/polyfill";

export const getCurrentI18n = (): I18n =>
  getI18n(useSettingsStore.getState().locale);
