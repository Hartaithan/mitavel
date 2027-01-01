import type { TranslationDictionary } from "@/i18n/models/translation";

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
    today: "Сегодня",
    done: "Готово",
    noOptions: "Нет доступных вариантов",
  },
  draft: {
    unsavedChanges: "Несохраненные изменения",
    liveProjectionActive: "Живой прогноз активен",
    saveBaseline: "Сохранить базу",
    revert: "Сбросить",
    badges: {
      new: "Новый",
      edited: "Изменен",
    },
    revertDialog: {
      title: "Сбросить изменения черновика?",
      description:
        "Все несохраненные правки инструментов, правил денежных потоков и параметров прогноза будут отменены и возвращены к последней сохраненной базе.",
      confirm: "Сбросить изменения",
    },
    toast: {
      saved: "База сохранена",
      reverted: "Черновик сброшен к сохраненной базе",
      storageUnavailable:
        "Применено в памяти, но хранилище устройства недоступно",
    },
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
  shell: {
    brandSubtitle: "Планировщик портфеля",
    forecastFromLabel: "Прогноз с",
    displayCurrencyLabel: "Валюта",
    manualFxLabel: "Курс FX",
    primaryNavigationLabel: "Основная навигация",
    sidebarNavigationLabel: "Боковая навигация",
    placeholders: {
      overview: "Обзор портфеля и прогнозы появятся здесь.",
      portfolio:
        "Ваши вклады, накопительные счета и денежные потоки появятся здесь.",
      maturities: "Предстоящие погашения и планы пролонгации появятся здесь.",
      settings:
        "Настройки валюты, курса FX, языка и резервного копирования появятся здесь.",
    },
  },
  notFound: {
    title: "Страница не найдена",
    description: "Запрошенная страница не существует или была перемещена.",
    backToOverview: "Вернуться в Обзор",
  },
  backup: {
    importButton: "Импорт JSON-копии",
  },
  errorBoundary: {
    title: "Что-то пошло не так",
    description:
      "Непредвиденная ошибка прервала отображение экрана. Ваши локальные данные надежно сохранены на устройстве.",
    retry: "Повторить",
  },
  overview: {
    header: {
      emptySubtitle: "Симулятор прогноза портфеля",
      searchPortfolio: "Поиск по портфелю",
      upcomingMaturities: "Предстоящие погашения",
      upcomingMaturitiesUrgent: "Предстоящие погашения, требуется внимание",
    },
    hero: {
      totalPortfolioCurrent: "Весь портфель · Сейчас",
      monthlyIncomeNow: "{{amount}} / мес сейчас",
    },
    yield: {
      nominalInline: "{{rate}}% номинал.",
      openBreakdownLabel: "Открыть детали эффективной доходности портфеля",
      sheetTitle: "Эффективная доходность портфеля",
      sheetSubtitle: "Годовые ставки, взвешенные по активному балансу",
      weightedNominalYield: "Средневзвешенная номинальная",
      afterTaxLabel: "После налога ({{status}})",
      realYieldLabel: "Реальная доходность ({{status}})",
      modeOff: "выкл.",
      fisherNote:
        "Формула Фишера: (1 + эффективная доходность) / (1 + инфляция) - 1. Когда режимы налогов и инфляции выключены, посленалоговая и реальная доходность равны номинальной ставке портфеля.",
      byCurrencyTitle: "Номинальная доходность по валютам",
      byCurrencySubtitle: "Взвешено по активному балансу",
      byCurrencySubtitleWithFx: "Взвешено по активному балансу · {{fx}}",
      fxRatePair: "1 {{from}} = {{rate}} {{to}}",
      currencyShare: "{{currency}} · {{share}}%",
      nativeAndConverted: "{{native}} · {{converted}}",
      noActiveCapitalNote: "Нет активного капитала на дату расчета прогноза.",
    },
    chart: {
      title: "Прогноз",
      chartAccessibilityLabel: "График прогноза портфеля",
      scrubberLabel: "Дата прогноза",
      scrubberValue: "{{date}}, {{value}}",
      metricGroupLabel: "Метрика прогноза",
      metricCapital: "Капитал",
      metricMonthly: "В месяц",
      horizonGroupLabel: "Горизонт прогноза",
      horizons: {
        12: "1Г",
        18: "18М",
        36: "3Г",
        60: "5Л",
      },
      customHorizonLabel: "{{count}}М",
      monthlyBasisGroupLabel: "База расчета за месяц",
      basisAccrued: "Начислено",
      basisPaid: "Выплачено",
      basisAccruedDescription: "Начислено: равномерный ежемесячный доход",
      basisPaidDescription:
        "Выплачено: фактические выплаты (включая погашения)",
      legendTotal: "Всего",
      legendInvested: "Вложено",
      pointDetailAnchor: "Стартовый портфель",
      pointDetailNoEvents: "Плановое начисление",
      pointDetailMaturityWithdraw: "{{name}} переходит в свободные",
      pointDetailMaturityRollover: "{{name}} пролонгируется",
      pointDetailMaturityTransfer: "{{name}} переводится при погашении",
      pointDetailMoreEvents: "{{primary}} + еще {{count}}",
      pointDetailInvested: "Вложено {{amount}}",
      pointDetailBasisComparison: "{{basis}} {{amount}}",
    },
    summary: {
      byEndDate: "К {{date}}:",
      earnedInline: "({{amount}} доход)",
      investedCapital: "Вложенный капитал",
      openingAndNet: "Старт {{opening}} · Потоки {{net}}",
      earnedInterest: "Начисленный доход ({{horizon}})",
      earnedPctOnInvested: "{{pct}} к вложенному",
      idleWarning:
        "{{amount}} окажутся в свободных средствах под 0% к {{date}} после погашения вкладов.",
    },
    states: {
      loadingLabel: "Загрузка прогноза портфеля",
      errorTitle: "Данные прогноза недоступны",
      errorDescription:
        "Не удалось загрузить прогноз портфеля. Перезапустите приложение или проверьте данные.",
      staleDataBanner:
        "Показан последний доступный прогноз. Не удалось обновить расчет.",
    },
    empty: {
      title: "Начните прогнозировать пассивный доход",
      description:
        "Добавьте вклады и накопительные счета, чтобы моделировать сложный процент, пролонгацию погашений, налоги и реальную покупательную способность - все данные хранятся локально на устройстве.",
      addFirstInstrument: "Добавить первый инструмент",
      highlights: {
        taxAndInflationTitle: "Налоги и реальная инфляция",
        taxAndInflationDescription:
          "Сравнивайте номинальную, посленалоговую, официальную и личную реальную доходность.",
        maturityAlertsTitle: "Контроль погашений",
        maturityAlertsDescription:
          "Заранее замечайте вклады, переходящие в свободные средства под 0%, и планируйте пролонгации.",
        expenseCoverageTitle: "Покрытие расходов",
        expenseCoverageDescription:
          "Отслеживайте, какую долю ежемесячных расходов покрывает пассивный доход сейчас и в будущем.",
      },
    },
  },
  maturities: {
    header: {
      emptySubtitle: "Нет предстоящих погашений вкладов",
    },
    empty: {
      title: "Нет предстоящих погашений",
      description:
        "В портфеле пока нет срочных вкладов с предстоящей датой погашения. Добавьте вклад, чтобы отслеживать риск простоя и планировать пролонгации.",
      addTermDeposit: "Добавить вклад",
    },
  },
  portfolio: {
    header: {
      title: "Портфель",
      addInstrument: "Добавить инструмент",
      addCashFlow: "Добавить поток",
      emptySubtitle: "Инструменты еще не добавлены",
      summarySubtitle: "{{active}} активн. · {{planned}} план.",
      summaryWithRulesSubtitle:
        "{{active}} активн. · {{planned}} план. · {{rules}}",
      activeCount: {
        one: "{{count}} активный",
        few: "{{count}} активных",
        many: "{{count}} активных",
        other: "{{count}} активных",
      },
      plannedCount: {
        one: "{{count}} плановый",
        few: "{{count}} плановых",
        many: "{{count}} плановых",
        other: "{{count}} плановых",
      },
      rulesCount: {
        one: "{{count}} правило",
        few: "{{count}} правила",
        many: "{{count}} правил",
        other: "{{count}} правила",
      },
    },
    summary: {
      regionLabel: "Сводка портфеля",
      loadingLabel: "Загрузка сводки портфеля",
      activeCapital: "Активный капитал",
      monthlyRunRate: "{{amount}}/мес",
      activeInstruments: {
        one: "{{count}} активный инструмент",
        few: "{{count}} активных инструмента",
        many: "{{count}} активных инструментов",
        other: "{{count}} активных инструментов",
      },
      plannedInstruments: {
        one: "{{count}} плановый",
        few: "{{count}} плановых",
        many: "{{count}} плановых",
        other: "{{count}} плановых",
      },
      weightedNominalYield: "Средневзвешенная ставка",
      ratePerAnnumUnit: "годовых",
      perCurrencyRate: "{{currency}} {{rate}}%",
      idleCapital: "Свободные средства",
      zeroYieldLabel: "Доходность 0%",
      idleUnallocated: "Не размещено",
      idleAllocated: "Все размещено",
      noActiveCapital: "Нет активного капитала",
      noActiveInstruments: "Нет активных инструментов",
    },
    filters: {
      all: "Все",
      deposits: "Вклады",
      savings: "Накопительные",
      planned: "Плановые",
      withCount: "{{label}} ({{count}})",
      searchPlaceholder: "Название или код валюты",
      searchLabel: "Поиск по названию или коду валюты",
      clearFilters: "Сбросить фильтры",
    },
    card: {
      badges: {
        termDeposit: "Вклад",
        savings: "Накопительный",
        planned: "Плановый",
        matured: "Погашен",
        withdrawAtMaturity: "Вывод при погашении",
      },
      rollover: {
        openingAddition: "Начальное пополнение",
        fromSource: "Из {{source}}",
      },
      unnamed: {
        termDeposit: "Вклад без названия",
        savingsAccount: "Накопительный счет без названия",
      },
      lifecycle: {
        matures: "Погашение {{date}}",
        matured: "Погашен {{date}}",
        starts: "Старт {{date}}",
        perpetual: "Бессрочный",
      },
      balanceAnchor: "На {{date}}",
      monthlyYield: "{{amount}}/мес",
      fxEquivalent: "{{amount}} по курсу {{rate}}",
      routing: {
        capitalize: "Капитализация",
        transfer: "Перевод на {{target}}",
        transferMissing: "Перевод на удаленный счет",
        withdraw: "Вывод в свободные средства",
      },
      payout: {
        firstDayOfMonth: "1-го числа месяца",
        lastDayOfMonth: "Последний день месяца",
        dayOfMonth: "{{day}}-го числа месяца",
        atMaturity: "В конце срока",
      },
      accrual: {
        dailyBalance: "Ежедневный остаток",
        minMonthlyBalance: "Мин. остаток за месяц",
      },
      maturity: {
        withdraw: "Вывод в свободные средства",
        transfer: "Перевод на {{target}}",
        transferMissing: "Перевод на удаленный счет",
        rollover: "Пролонгация в {{target}}",
        rolloverWithAmount: "Пролонгация {{amount}} в {{target}}",
        rolloverMissing: "Пролонгация в удаленный счет",
        rolloverMissingWithAmount: "Пролонгация {{amount}} в удаленный счет",
      },
      capabilities: {
        replenishable: "Пополняемый",
        partialWithdrawal: "Частичное снятие",
      },
      actions: {
        override: "Коррекция",
        edit: "Изменить",
      },
    },
    form: {
      addTitle: "Добавить инструмент",
      editTitle: "Изменить инструмент",
      editTitleWithName: "Редактирование: {{name}}",
      subtitle: "Изменения применяются к черновику.",
      createSubmit: "Добавить в черновик",
      saveSubmit: "Применить к черновику",
      kind: {
        label: "Тип инструмента",
        termDeposit: "Вклад",
        savings: "Накопительный",
      },
      nameLabel: "Название (необязательно)",
      namePlaceholder: "Например, Вклад Банк А",
      currencyLabel: "Валюта",
      balanceLabel: "Баланс ({{currency}})",
      plannedBalanceLabel: "Начальное пополнение ({{currency}})",
      balancePlaceholder: "0",
      rateLabel: "Годовая ставка (%)",
      ratePlaceholder: "Например, 16,5",
      balanceAnchorDateLabel: "Дата фиксации баланса",
      plannedAnchorHint:
        "Привязана к дате старта. Начальный баланс вступит в силу {{date}} вместе с возможной пролонгацией.",
      startDateLabel: "Дата открытия",
      maturityDateLabel: "Дата погашения",
      savingsPerpetualNote: "Бессрочный счет. Без даты погашения.",
      rules: {
        title: "Выплаты и правила",
        fixedPrincipal: "Без пополнения",
        accrualSectionTitle: "Как начисляются проценты",
        depositAccrualNote: "На ежедневный остаток",
        payoutSectionTitle: "Когда выплачиваются проценты",
        payoutScheduleLabel: "График выплат",
        payoutOptions: {
          firstDayOfMonth: "1-го числа месяца",
          lastDayOfMonth: "Последний день месяца",
          dayOfMonth: "Выбранное число месяца",
          atMaturity: "В конце срока",
        },
        payoutDayLabel: "День выплаты (1-31)",
        payoutDayPlaceholder: "1-31",
        accrualBasisLabel: "База начисления",
        accrualOptions: {
          dailyBalance: "Ежедневный остаток",
          minMonthlyBalance: "Мин. остаток за месяц",
        },
        minMonthlyBalanceNote:
          "При этом способе начисления выплата происходит 1-го числа каждого месяца.",
        interestRoutingLabel: "Маршрутизация процентов",
        routingOptions: {
          capitalize: "Капитализация",
          transfer: "Перевод на другой счет",
          withdraw: "Вывод в свободные средства",
        },
        routingTargetLabel: "Счет зачисления",
        routingTargetPlaceholder: "Выберите инструмент",
        noCompatibleRoutingTargets:
          "Нет подходящих пополняемых инструментов в этой валюте.",
        maturitySectionTitle: "При погашении",
        maturitySummaryWithDate: "{{action}} · {{date}}",
        maturitySummaryWithdraw: "Вывод",
        maturitySummaryTransfer: "Перевод на {{target}}",
        maturitySummaryTransferPending: "Перевод",
        maturitySummaryRollover: "Пролонгация в {{target}}",
        maturitySummaryRolloverPending: "Пролонгация",
        maturityActionLabel: "Действие при погашении",
        maturityOptions: {
          withdraw: "Вывод в свободные средства",
          transfer: "Перевод на другой счет",
          rollover: "Пролонгация в новый",
        },
        maturityTargetLabel: "Счет зачисления",
        maturityRolloverTargetLabel: "Преемник",
        maturityTargetPlaceholder: "Выберите инструмент",
        noCompatibleTransferTargets:
          "Нет подходящих пополняемых инструментов на дату погашения.",
        noCompatibleRolloverTargets:
          "Нет плановых инструментов в этой валюте с датой старта в день погашения.",
        rolloverAmountLabel: "Сумма пролонгации ({{currency}}, необязательно)",
        rolloverAmountPlaceholder: "Вся сумма",
        replenishableLabel: "Пополняемый",
        partialWithdrawalLabel: "Частичное снятие",
      },
      discard: {
        title: "Отменить изменения?",
        description: "Несохраненные изменения инструмента будут потеряны.",
        stay: "Продолжить",
        confirm: "Сбросить",
      },
    },
    delete: {
      button: "Удалить инструмент",
      title: "Удалить инструмент?",
      description: "Вы уверены, что хотите удалить {{name}} из черновика?",
      referencesWarning:
        "На этот инструмент ссылаются другие записи. Они не будут удалены, а зависимые переводы безопасно перейдут в свободные средства.",
      routingReference: "Проценты с {{name}}",
      maturityReference: "Погашение с {{name}}",
      cashFlowReference: "Правило потока: {{name}}",
      confirm: "Удалить",
      cancel: "Отмена",
    },
    validation: {
      balanceRequired: "Введите баланс.",
      balanceInvalid: "Введите корректное конечное число.",
      balanceNegative: "Баланс не может быть отрицательным.",
      rateRequired: "Введите годовую ставку.",
      rateInvalid: "Введите корректное значение ставки.",
      rateNegative: "Ставка не может быть отрицательной.",
      rateTooHigh: "Ставка не может превышать 1000%.",
      dateInvalid: "Введите корректную дату (ГГГГ-ММ-ДД).",
      maturityBeforeOrEqualStart:
        "Дата погашения должна быть позже даты открытия.",
      anchorBeforeStart:
        "Дата фиксации баланса не может быть раньше даты открытия.",
      anchorAfterCalculationDate:
        "Дата фиксации баланса не может быть позже {{date}}.",
      anchorTooOld:
        "Дата фиксации баланса не может быть раньше {{date}} более чем на 120 месяцев.",
      plannedAnchorMustEqualStart:
        "Для планового инструмента дата фиксации должна совпадать с датой старта.",
      payoutDayInvalid: "Введите целое число от 1 до 31.",
      savingsAtMaturityInvalid:
        "Для накопительного счета нельзя выбрать выплату в конце срока.",
      minMonthlyRequiresFirstDay:
        "При расчете по мин. остатку выплата возможна только 1-го числа месяца.",
      routingTargetRequired: "Выберите счет для перевода процентов.",
      routingTargetNotFound: "Выбранный счет для процентов не найден.",
      routingSelfTarget: "Нельзя переводить проценты на тот же инструмент.",
      routingCurrencyMismatch:
        "Валюта счета зачисления должна совпадать с валютой инструмента.",
      routingTargetNotReplenishable:
        "Счет для перевода процентов должен быть пополняемым.",
      routingCycleDetected:
        "Выбранный перевод образует цикл маршрутизации процентов.",
      maturityTargetRequired: "Выберите целевой инструмент для погашения.",
      maturityTargetNotFound: "Выбранный целевой инструмент не найден.",
      maturitySelfTarget:
        "Инструмент не может ссылаться сам на себя при погашении.",
      maturityCurrencyMismatch: "Валюта целевого инструмента должна совпадать.",
      maturityTargetNotReplenishable:
        "Целевой инструмент для перевода должен быть пополняемым.",
      maturityTargetUnavailable:
        "Целевой инструмент должен действовать на дату погашения ({{date}}).",
      rolloverStartDateMismatch:
        "Дата старта инструмента пролонгации должна совпадать с датой погашения ({{date}}).",
      rolloverAmountInvalid:
        "Сумма пролонгации должна быть положительным числом.",
      dependentBannerTitle: "Невозможно сохранить из-за зависимых связей",
      dependentCurrencyChange:
        "Нельзя изменить валюту: на инструмент ссылаются {{dependents}}.",
      dependentDisableReplenishable:
        "Нельзя отключить пополнение: сюда поступают переводы из {{dependents}}.",
      dependentDisablePartialWithdrawal:
        "Нельзя запретить снятие: правило расхода {{dependents}} привязано к этому счету.",
      dependentStartDateShift:
        "Нельзя изменить дату старта: от нее зависят {{dependents}}.",
      dependentGeneric: "Это изменение нарушает связь с {{dependents}}.",
    },
    override: {
      title: "Коррекция баланса",
      subtitle: "{{name}} · {{rate}}",
      description:
        "Заменяет расчетный баланс с выбранной даты без создания отдельной истории операций.",
      calculatedOn: "Расчет на {{date}}",
      unavailableValue: "Недоступно",
      actualPreviewLabel: "Фактический баланс",
      enterBalancePlaceholder: "Введите баланс",
      deltaLabel: "Разница",
      deltaPending: "Ожидание",
      actualBalanceLabel: "Фактический баланс ({{currency}})",
      actualBalancePlaceholder: "0",
      anchorDateLabel: "Дата фиксации баланса",
      approximateWarning:
        "Приблизительный расчет: исключены входящие источники с более поздней датой фиксации ({{sources}}).",
      preAnchorNotice:
        "Расчетный баланс недоступен до текущей даты фиксации ({{date}}). Вы все равно можете применить коррекцию.",
      submit: "Применить коррекцию",
    },
    toast: {
      instrumentCreated: "Инструмент {{name}} добавлен",
      instrumentUpdated: "Инструмент {{name}} обновлен",
      instrumentDeleted: "Инструмент {{name}} удален",
      balanceOverridden: "Баланс {{name}} обновлен",
      saveFailed: "Не удалось сохранить изменения. Проверьте введенные данные.",
    },
    empty: {
      noInstrumentsTitle: "Инструментов пока нет",
      noInstrumentsDescription:
        "Добавьте вклады, накопительные счета или плановые инструменты для расчета прогноза портфеля.",
      addInstrument: "Добавить инструмент",
      addFirstInstrument: "Добавить первый инструмент",
      noMatchesTitle: "Ничего не найдено",
      noMatchesDescription: "Попробуйте изменить фильтр или поисковый запрос.",
      clearFilters: "Сбросить фильтры",
    },
    error: {
      title: "Данные прогноза недоступны",
      description:
        "Не удалось загрузить расчеты портфеля. Перезапустите приложение или проверьте данные.",
    },
  },
  cashFlows: {
    section: {
      title: "Правила потоков",
      titleWithCount: "Правила потоков ({{count}})",
      subtitle: "Регулярные и разовые денежные потоки",
      addButton: "Добавить поток",
      addButtonShort: "Добавить",
    },
    empty: {
      title: "Правил потоков пока нет",
      description:
        "Добавьте регулярные или разовые пополнения и снятия для моделирования денежных потоков.",
      noEligibleTargetsTitle: "Нет подходящих инструментов",
      noEligibleTargetsDescription:
        "Включите «Пополняемый» или «Частичное снятие» у инструмента, чтобы добавить правила потоков.",
    },
    direction: {
      contribution: "Пополнение",
      contributionWithSign: "Пополнение (+)",
      withdrawal: "Снятие",
      withdrawalWithSign: "Снятие (-)",
    },
    scheduleKind: {
      label: "График",
      recurring: "Регулярно",
      oneOff: "Разово",
    },
    cadence: {
      label: "Периодичность",
      weekly: "Еженедельно",
      biweekly: "Раз в 2 нед.",
      monthly: "Ежемесячно",
      quarterly: "Ежеквартально",
      annual: "Ежегодно",
    },
    row: {
      unnamedContribution: "Пополнение",
      unnamedWithdrawal: "Снятие",
      scheduleLabel: "График:",
      accountLabel: "Счет:",
      targetMissing: "Счет удален",
      targetIncompatibleContribution: "Без пополнения",
      targetIncompatibleWithdrawal: "Снятие запрещено",
      targetMatured: "Счет погашен",
      scheduleOneOff: "Разово · {{date}}",
      scheduleRecurring: "{{cadence}} · с {{startDate}}",
      scheduleRecurringRange: "{{cadence}} · {{startDate}} - {{endDate}}",
      scheduleRecurringWithDay: "{{cadence}} ({{day}}-го) · с {{startDate}}",
      scheduleRecurringRangeWithDay:
        "{{cadence}} ({{day}}-го) · {{startDate}} - {{endDate}}",
      editAction: "Изменить",
    },
    form: {
      addTitle: "Новое правило потока",
      editTitle: "Редактировать правило",
      editTitleWithName: "Редактирование: {{name}}",
      subtitle: "Изменения сразу обновляют прогноз черновика",
      createSubmit: "Создать правило",
      saveSubmit: "Сохранить изменения",
      directionLabel: "Направление",
      nameLabel: "Название (необязательно)",
      namePlaceholder: "Например, Ежемесячное пополнение",
      targetLabel: "Целевой инструмент",
      targetPlaceholder: "Выберите инструмент",
      noCompatibleContributionTargets:
        "Нет инструментов с разрешенным пополнением. Включите «Пополняемый» у инструмента.",
      noCompatibleWithdrawalTargets:
        "Нет инструментов с разрешенным частичным снятием. Включите «Частичное снятие» у инструмента.",
      targetClearedNotice:
        "Выбранный инструмент не подходит для этого направления. Выберите другой счет.",
      amountLabel: "Сумма",
      amountLabelWithCurrency: "Сумма ({{currency}})",
      amountPlaceholder: "0",
      dateLabel: "Дата операции",
      startDateLabel: "Дата начала",
      endDateLabel: "Дата окончания (необязательно)",
      endDatePlaceholder: "Без ограничения",
      clearEndDate: "Очистить",
      dayOfMonthLabel: "День месяца (необязательно, 1-31)",
      dayOfMonthPlaceholder: "Как в дате начала",
      dayOfMonthHelper:
        "Дни 29-31 переносятся на последний день коротких месяцев.",
      discard: {
        title: "Отменить изменения?",
        description: "Несохраненные изменения правила будут потеряны.",
        stay: "Продолжить",
        confirm: "Сбросить",
      },
    },
    delete: {
      button: "Удалить правило",
      title: "Удалить правило потока?",
      description: "Вы уверены, что хотите удалить «{{name}}» из черновика?",
      confirm: "Удалить",
      cancel: "Отмена",
    },
    validation: {
      amountRequired: "Введите сумму.",
      amountInvalid: "Введите корректное конечное число.",
      amountNonPositive: "Сумма должна быть больше нуля.",
      targetRequired: "Выберите целевой инструмент.",
      targetNotFound: "Выбранный инструмент больше не существует.",
      targetNotReplenishable:
        "Для пополнения целевой инструмент должен быть пополняемым.",
      withdrawalNotAllowed:
        "Целевой инструмент должен разрешать частичное снятие.",
      targetMatured:
        "Целевой инструмент уже погашен. Выберите действующий или плановый инструмент.",
      dateInvalid: "Введите корректную дату (ГГГГ-ММ-ДД).",
      endDateBeforeStart: "Дата окончания не может быть раньше даты начала.",
      dayOfMonthInvalid: "Введите целое число от 1 до 31.",
    },
    toast: {
      created: "Правило «{{name}}» добавлено",
      updated: "Правило «{{name}}» обновлено",
      deleted: "Правило «{{name}}» удалено",
      saveFailed:
        "Не удалось сохранить правило потока. Проверьте введенные данные.",
    },
  },
} as const satisfies TranslationDictionary;
