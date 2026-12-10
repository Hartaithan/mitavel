import type { TranslationDictionary } from "@/i18n/types";

export const ru = {
  nav: {
    overview: "Обзор",
    portfolio: "Портфель",
    maturities: "Погашения",
    settings: "Настройки",
  },
  common: {
    save: "Сохранить",
    cancel: "Отмена",
    revert: "Сбросить",
    seeAll: "Смотреть все",
    add: "Добавить",
    delete: "Удалить",
    edit: "Изменить",
    close: "Закрыть",
  },
  draft: {
    unsavedChanges: "Несохраненные изменения",
    saveBaseline: "Сохранить базу",
    revert: "Сбросить",
  },
  datePicker: {
    pickDate: "Выберите дату",
  },
  currencies: {
    RUB: "Российский рубль",
    USD: "Доллар США",
  },
  templates: {
    forecastRange: "Прогноз · {{range}}",
    ratePerAnnum: "{{rate}}% годовых",
    perMonth: "{{amount}} / мес",
    perYear: "{{amount}} / год",
  },
  modes: {
    afterTax: "После налога",
    inflation: "Инфляция",
    monthlyExpenses: "Ежемесячные расходы",
  },
  counts: {
    instruments: {
      one: "{{count}} инструмент",
      few: "{{count}} инструмента",
      many: "{{count}} инструментов",
      other: "{{count}} инструмента",
    },
    months: {
      one: "{{count}} месяц",
      few: "{{count}} месяца",
      many: "{{count}} месяцев",
      other: "{{count}} месяца",
    },
    days: {
      one: "{{count}} день",
      few: "{{count}} дня",
      many: "{{count}} дней",
      other: "{{count}} дня",
    },
    maturities: {
      one: "{{count}} погашение",
      few: "{{count}} погашения",
      many: "{{count}} погашений",
      other: "{{count}} погашения",
    },
  },
} as const satisfies TranslationDictionary;
