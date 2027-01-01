import type { CurrencyCode } from "@/models/currency";

export const en = {
  nav: {
    overview: "Overview",
    portfolio: "Portfolio",
    maturities: "Maturities",
    settings: "Settings",
  },
  common: {
    save: "Save",
    cancel: "Cancel",
    revert: "Revert",
    seeAll: "See all",
    add: "Add",
    delete: "Delete",
    edit: "Edit",
    close: "Close",
    today: "Today",
    done: "Done",
    noOptions: "No options available",
  },
  draft: {
    unsavedChanges: "Unsaved draft changes",
    liveProjectionActive: "Live projection active",
    saveBaseline: "Save baseline",
    revert: "Revert",
    badges: {
      new: "New",
      edited: "Edited",
    },
    revertDialog: {
      title: "Revert draft changes?",
      description:
        "All unsaved edits to instruments, cash-flow rules, and forecast settings will be discarded and restored to the last saved baseline.",
      confirm: "Revert changes",
    },
    toast: {
      saved: "Baseline saved",
      reverted: "Draft reverted to saved baseline",
      storageUnavailable:
        "Applied in memory, but device storage is unavailable",
    },
  },
  datePicker: {
    pickDate: "Pick a date",
  },
  currencies: {
    RUB: "Russian Ruble",
    USD: "US Dollar",
  } satisfies Record<CurrencyCode, string>,
  templates: {
    forecastRange: "Forecast · {{range}}",
    ratePerAnnum: "{{rate}}% p.a.",
    perMonth: "{{amount}} / mo",
    perYear: "{{amount}} / yr",
  },
  modes: {
    afterTax: "After-Tax",
    inflation: "Inflation",
    monthlyExpenses: "Monthly Expenses",
  },
  counts: {
    instruments: {
      one: "{{count}} instrument",
      other: "{{count}} instruments",
    },
    months: {
      one: "{{count}} month",
      other: "{{count}} months",
    },
    days: {
      one: "{{count}} day",
      other: "{{count}} days",
    },
    maturities: {
      one: "{{count}} maturity",
      other: "{{count}} maturities",
    },
  },
  shell: {
    brandSubtitle: "Portfolio Planner",
    forecastFromLabel: "Forecast from",
    displayCurrencyLabel: "Display",
    manualFxLabel: "Manual FX",
    primaryNavigationLabel: "Primary navigation",
    sidebarNavigationLabel: "Sidebar navigation",
    placeholders: {
      overview: "Portfolio overview and projections will appear here.",
      portfolio:
        "Your deposits, savings accounts, and cash flows will appear here.",
      maturities: "Upcoming maturities and rollover plans will appear here.",
      settings:
        "Display currency, manual FX rates, language, and backup settings will appear here.",
    },
  },
  notFound: {
    title: "Page not found",
    description: "The page you are looking for does not exist or was moved.",
    backToOverview: "Back to Overview",
  },
  backup: {
    importButton: "Import JSON backup",
  },
  errorBoundary: {
    title: "Something went wrong",
    description:
      "An unexpected error interrupted this screen. Your local data remains safely stored on this device.",
    retry: "Try again",
  },
  overview: {
    header: {
      emptySubtitle: "Simulator-first portfolio forecast",
      searchPortfolio: "Search portfolio",
      upcomingMaturities: "Upcoming maturities",
      upcomingMaturitiesUrgent: "Upcoming maturities, attention needed",
    },
    hero: {
      totalPortfolioCurrent: "Total portfolio · Current",
      monthlyIncomeNow: "{{amount}} / mo now",
    },
    yield: {
      nominalInline: "{{rate}}% nominal",
      openBreakdownLabel: "Open effective portfolio yield breakdown",
      sheetTitle: "Effective Portfolio Yield",
      sheetSubtitle: "Annual rates weighted by active balance",
      weightedNominalYield: "Weighted nominal yield",
      afterTaxLabel: "After-tax ({{status}})",
      realYieldLabel: "Real yield ({{status}})",
      modeOff: "off",
      fisherNote:
        "Fisher equation: (1 + effective yield) / (1 + inflation) - 1. When tax and inflation modes are off, after-tax and real yields match the nominal portfolio rate.",
      byCurrencyTitle: "Nominal yield by currency",
      byCurrencySubtitle: "Weighted by active balance",
      byCurrencySubtitleWithFx: "Weighted by active balance · {{fx}}",
      fxRatePair: "1 {{from}} = {{rate}} {{to}}",
      currencyShare: "{{currency}} · {{share}}%",
      nativeAndConverted: "{{native}} · {{converted}}",
      noActiveCapitalNote: "No active capital at the forecast anchor date.",
    },
    chart: {
      title: "Projection",
      chartAccessibilityLabel: "Portfolio projection chart",
      scrubberLabel: "Projection date",
      scrubberValue: "{{date}}, {{value}}",
      metricGroupLabel: "Projection metric",
      metricCapital: "Capital",
      metricMonthly: "Monthly",
      horizonGroupLabel: "Projection horizon",
      horizons: {
        12: "1Y",
        18: "18M",
        36: "3Y",
        60: "5Y",
      },
      customHorizonLabel: "{{count}}M",
      monthlyBasisGroupLabel: "Monthly basis",
      basisAccrued: "Accrued",
      basisPaid: "Paid",
      basisAccruedDescription: "Accrued: smoothed monthly earned run-rate",
      basisPaidDescription:
        "Paid: actual cash payouts (incl. maturity lump sums)",
      legendTotal: "Total",
      legendInvested: "Invested",
      pointDetailAnchor: "Starting portfolio",
      pointDetailNoEvents: "Regular accrual",
      pointDetailMaturityWithdraw: "{{name}} matures to idle",
      pointDetailMaturityRollover: "{{name}} rolls over",
      pointDetailMaturityTransfer: "{{name}} transfers at maturity",
      pointDetailMoreEvents: "{{primary}} +{{count}} more",
      pointDetailInvested: "Invested {{amount}}",
      pointDetailBasisComparison: "{{basis}} {{amount}}",
    },
    summary: {
      byEndDate: "By {{date}}:",
      earnedInline: "({{amount}} earned)",
      investedCapital: "Invested capital",
      openingAndNet: "Opening {{opening}} · Net {{net}}",
      earnedInterest: "Earned interest ({{horizon}})",
      earnedPctOnInvested: "{{pct}} on invested",
      idleWarning:
        "{{amount}} projected to sit idle at 0% by {{date}} after deposits mature.",
    },
    states: {
      loadingLabel: "Loading portfolio projection",
      errorTitle: "Projection data unavailable",
      errorDescription:
        "Could not load portfolio projections. Please restart the app or check your data.",
      staleDataBanner:
        "Showing the last available projection. Live recalculation failed to refresh.",
    },
    empty: {
      title: "Start projecting your passive income",
      description:
        "Add your term deposits and savings accounts to simulate compound growth, maturity rollovers, taxes, and real purchasing power - all stored locally on your device.",
      addFirstInstrument: "Add first instrument",
      highlights: {
        taxAndInflationTitle: "Tax & Real Inflation",
        taxAndInflationDescription:
          "Compare nominal, after-tax, official, and personal real yield side by side.",
        maturityAlertsTitle: "Maturity Drop-Off Alerts",
        maturityAlertsDescription:
          "Spot deposits maturing to 0% idle cash early and plan rollovers with before/after deltas.",
        expenseCoverageTitle: "Expense Coverage",
        expenseCoverageDescription:
          "Track how much of your monthly living target is covered by passive income today and ahead.",
      },
    },
  },
  maturities: {
    header: {
      emptySubtitle: "No fixed-term deposits maturing",
    },
    empty: {
      title: "No upcoming deposit maturities",
      description:
        "Your portfolio currently has no upcoming fixed-term deposits. Add a term deposit to track drop-off risk and plan successor rollovers here.",
      addTermDeposit: "Add term deposit",
    },
  },
  portfolio: {
    header: {
      title: "Portfolio",
      addInstrument: "Add Instrument",
      addCashFlow: "Add Cash Flow",
      emptySubtitle: "No instruments added yet",
      summarySubtitle: "{{active}} active · {{planned}} planned",
      summaryWithRulesSubtitle:
        "{{active}} active · {{planned}} planned · {{rules}}",
      activeCount: {
        one: "{{count}} active",
        other: "{{count}} active",
      },
      plannedCount: {
        one: "{{count}} planned",
        other: "{{count}} planned",
      },
      rulesCount: {
        one: "{{count}} rule",
        other: "{{count}} rules",
      },
    },
    summary: {
      regionLabel: "Portfolio summary",
      loadingLabel: "Loading portfolio summary",
      activeCapital: "Active capital",
      monthlyRunRate: "{{amount}}/mo",
      activeInstruments: {
        one: "{{count}} active instrument",
        other: "{{count}} active instruments",
      },
      plannedInstruments: {
        one: "{{count}} planned",
        other: "{{count}} planned",
      },
      weightedNominalYield: "Weighted nominal yield",
      ratePerAnnumUnit: "p.a.",
      perCurrencyRate: "{{currency}} {{rate}}%",
      idleCapital: "Idle capital",
      zeroYieldLabel: "0% yield",
      idleUnallocated: "Needs allocation",
      idleAllocated: "100% deployed",
      noActiveCapital: "No active capital",
      noActiveInstruments: "No active instruments",
    },
    filters: {
      all: "All",
      deposits: "Deposits",
      savings: "Savings",
      planned: "Planned",
      withCount: "{{label}} ({{count}})",
      searchPlaceholder: "Name or currency code",
      searchLabel: "Search by name or currency code",
      clearFilters: "Clear filters",
    },
    card: {
      badges: {
        termDeposit: "Term Deposit",
        savings: "Savings",
        planned: "Planned",
        matured: "Matured",
        withdrawAtMaturity: "Withdraw at maturity",
      },
      rollover: {
        openingAddition: "Opening addition",
        fromSource: "From {{source}}",
      },
      unnamed: {
        termDeposit: "Unnamed Term Deposit",
        savingsAccount: "Unnamed Savings Account",
      },
      lifecycle: {
        matures: "Matures {{date}}",
        matured: "Matured {{date}}",
        starts: "Starts {{date}}",
        perpetual: "Perpetual",
      },
      balanceAnchor: "As of {{date}}",
      monthlyYield: "{{amount}}/mo",
      fxEquivalent: "{{amount}} at FX {{rate}}",
      routing: {
        capitalize: "Capitalizes",
        transfer: "Transfers to {{target}}",
        transferMissing: "Transfers to missing target",
        withdraw: "Withdraws to idle cash",
      },
      payout: {
        firstDayOfMonth: "1st of month",
        lastDayOfMonth: "Last day of month",
        dayOfMonth: "Day {{day}} of month",
        atMaturity: "At maturity",
      },
      accrual: {
        dailyBalance: "Daily balance",
        minMonthlyBalance: "Min monthly balance",
      },
      maturity: {
        withdraw: "Withdraw to idle cash",
        transfer: "Transfer to {{target}}",
        transferMissing: "Transfer to missing target",
        rollover: "Rollover to {{target}}",
        rolloverWithAmount: "Rollover {{amount}} to {{target}}",
        rolloverMissing: "Rollover to missing target",
        rolloverMissingWithAmount: "Rollover {{amount}} to missing target",
      },
      capabilities: {
        replenishable: "Replenishable",
        partialWithdrawal: "Partial withdrawal",
      },
      actions: {
        override: "Override",
        edit: "Edit",
      },
    },
    form: {
      addTitle: "Add Instrument",
      editTitle: "Edit Instrument",
      editTitleWithName: "Edit {{name}}",
      subtitle: "Changes apply to your Working Draft.",
      createSubmit: "Add to draft",
      saveSubmit: "Apply to draft",
      kind: {
        label: "Instrument type",
        termDeposit: "Term Deposit",
        savings: "Savings",
      },
      nameLabel: "Name (optional)",
      namePlaceholder: "e.g. Bank A Deposit",
      currencyLabel: "Currency",
      balanceLabel: "Balance ({{currency}})",
      plannedBalanceLabel: "Opening addition ({{currency}})",
      balancePlaceholder: "0",
      rateLabel: "Annual rate (%)",
      ratePlaceholder: "e.g. 16.5",
      balanceAnchorDateLabel: "Balance anchor date",
      plannedAnchorHint:
        "Locked to the start date. The opening balance takes effect on {{date}}, plus any rollover received.",
      startDateLabel: "Start date",
      maturityDateLabel: "Maturity date",
      savingsPerpetualNote: "Perpetual account. No maturity date.",
      rules: {
        title: "Payouts & Rules",
        fixedPrincipal: "Fixed principal",
        accrualSectionTitle: "How interest accrues",
        depositAccrualNote: "On the daily balance",
        payoutSectionTitle: "When interest is paid",
        payoutScheduleLabel: "Payout schedule",
        payoutOptions: {
          firstDayOfMonth: "1st of month",
          lastDayOfMonth: "Last day of month",
          dayOfMonth: "Day of month",
          atMaturity: "At maturity",
        },
        payoutDayLabel: "Payout day (1-31)",
        payoutDayPlaceholder: "1-31",
        accrualBasisLabel: "Accrual basis",
        accrualOptions: {
          dailyBalance: "Daily balance",
          minMonthlyBalance: "Min monthly balance",
        },
        minMonthlyBalanceNote:
          "Paid on the 1st of each month for this accrual basis.",
        interestRoutingLabel: "Interest routing",
        routingOptions: {
          capitalize: "Capitalize",
          transfer: "Transfer to target",
          withdraw: "Withdraw to idle cash",
        },
        routingTargetLabel: "Interest recipient",
        routingTargetPlaceholder: "Select target instrument",
        noCompatibleRoutingTargets:
          "No compatible replenishable instruments in this currency.",
        maturitySectionTitle: "At maturity",
        maturitySummaryWithDate: "{{action}} · {{date}}",
        maturitySummaryWithdraw: "Withdraw",
        maturitySummaryTransfer: "Transfer to {{target}}",
        maturitySummaryTransferPending: "Transfer",
        maturitySummaryRollover: "Roll over to {{target}}",
        maturitySummaryRolloverPending: "Roll over",
        maturityActionLabel: "Principal action",
        maturityOptions: {
          withdraw: "Withdraw to idle cash",
          transfer: "Transfer to target",
          rollover: "Rollover to target",
        },
        maturityTargetLabel: "Principal recipient",
        maturityRolloverTargetLabel: "Successor",
        maturityTargetPlaceholder: "Select target instrument",
        noCompatibleTransferTargets:
          "No compatible replenishable instruments open on maturity date.",
        noCompatibleRolloverTargets:
          "No planned instruments in this currency starting on maturity date.",
        rolloverAmountLabel: "Rollover amount ({{currency}}, optional)",
        rolloverAmountPlaceholder: "Full principal",
        replenishableLabel: "Replenishable",
        partialWithdrawalLabel: "Partial withdrawal",
      },
      discard: {
        title: "Discard unsaved changes?",
        description: "Your edits to this instrument have not been saved.",
        stay: "Keep editing",
        confirm: "Discard",
      },
    },
    delete: {
      button: "Delete Instrument",
      title: "Delete Instrument?",
      description:
        "Are you sure you want to remove {{name}} from your working draft?",
      referencesWarning:
        "Other items reference this instrument. Dependent links will safely fall back to idle cash in the engine without deleting those items.",
      routingReference: "Interest routing from {{name}}",
      maturityReference: "Maturity action from {{name}}",
      cashFlowReference: "Cash flow rule: {{name}}",
      confirm: "Delete",
      cancel: "Cancel",
    },
    validation: {
      balanceRequired: "Enter a balance.",
      balanceInvalid: "Enter a valid finite number.",
      balanceNegative: "Balance cannot be negative.",
      rateRequired: "Enter an annual rate.",
      rateInvalid: "Enter a valid finite percentage.",
      rateNegative: "Annual rate cannot be negative.",
      rateTooHigh: "Annual rate cannot exceed 1000%.",
      dateInvalid: "Enter a valid date (YYYY-MM-DD).",
      maturityBeforeOrEqualStart: "Maturity date must be after start date.",
      anchorBeforeStart: "Balance anchor date cannot be before start date.",
      anchorAfterCalculationDate:
        "Balance anchor date cannot be after {{date}}.",
      anchorTooOld:
        "Balance anchor date cannot be more than 120 months before {{date}}.",
      plannedAnchorMustEqualStart:
        "Planned instruments must anchor their balance to the start date.",
      payoutDayInvalid: "Enter a whole day between 1 and 31.",
      savingsAtMaturityInvalid:
        "Savings accounts do not support payout at maturity.",
      minMonthlyRequiresFirstDay:
        "Min monthly balance requires payouts on the 1st of month.",
      routingTargetRequired:
        "Select a target instrument for interest transfer.",
      routingTargetNotFound: "Selected routing target no longer exists.",
      routingSelfTarget: "An instrument cannot route interest to itself.",
      routingCurrencyMismatch:
        "Routing target must match this instrument's currency.",
      routingTargetNotReplenishable: "Routing target must be replenishable.",
      routingCycleDetected:
        "This transfer creates a circular interest routing cycle.",
      maturityTargetRequired:
        "Select a target instrument for the maturity action.",
      maturityTargetNotFound: "Selected maturity target no longer exists.",
      maturitySelfTarget: "An instrument cannot target itself on maturity.",
      maturityCurrencyMismatch:
        "Maturity target must match this instrument's currency.",
      maturityTargetNotReplenishable:
        "Maturity transfer target must be replenishable.",
      maturityTargetUnavailable:
        "Maturity target must be open on the maturity date ({{date}}).",
      rolloverStartDateMismatch:
        "Rollover target start date must equal maturity date ({{date}}).",
      rolloverAmountInvalid:
        "Custom rollover amount must be a positive number.",
      dependentBannerTitle: "Cannot save due to dependent links",
      dependentCurrencyChange:
        "Cannot change currency because {{dependents}} reference this instrument.",
      dependentDisableReplenishable:
        "Cannot disable replenishable because {{dependents}} transfer funds into this instrument.",
      dependentDisablePartialWithdrawal:
        "Cannot disable partial withdrawal because outflow rule {{dependents}} targets this instrument.",
      dependentStartDateShift:
        "Cannot change start date because {{dependents}} depend on this instrument's schedule.",
      dependentGeneric: "This change breaks a link from {{dependents}}.",
    },
    override: {
      title: "Force Balance Override",
      subtitle: "{{name}} · {{rate}}",
      description:
        "Replaces the simulated roll-forward balance from the selected date forward without adding a manual transaction ledger.",
      calculatedOn: "Calculated on {{date}}",
      unavailableValue: "Unavailable",
      actualPreviewLabel: "Actual bank balance",
      enterBalancePlaceholder: "Enter balance",
      deltaLabel: "Difference",
      deltaPending: "Pending",
      actualBalanceLabel: "Actual balance ({{currency}})",
      actualBalancePlaceholder: "0",
      anchorDateLabel: "Balance anchor date",
      approximateWarning:
        "Approximate balance: excluded incoming sources anchored after this date ({{sources}}).",
      preAnchorNotice:
        "No simulated balance is available prior to the current anchor date ({{date}}). You can still apply the override.",
      submit: "Apply Override",
    },
    toast: {
      instrumentCreated: "Added {{name}} to draft",
      instrumentUpdated: "Updated {{name}}",
      instrumentDeleted: "Deleted {{name}}",
      balanceOverridden: "Updated balance for {{name}}",
      saveFailed: "Could not save changes. Please review your inputs.",
    },
    empty: {
      noInstrumentsTitle: "No instruments yet",
      noInstrumentsDescription:
        "Add term deposits, savings accounts, or planned instruments to model your portfolio projection.",
      addInstrument: "Add Instrument",
      addFirstInstrument: "Add first instrument",
      noMatchesTitle: "No matching instruments",
      noMatchesDescription: "Try adjusting your filter or search query.",
      clearFilters: "Clear filters",
    },
    error: {
      title: "Projection data unavailable",
      description:
        "Could not load portfolio calculations. Please restart the app or check your data.",
    },
  },
  cashFlows: {
    section: {
      title: "Cash Flow Rules",
      titleWithCount: "Cash Flow Rules ({{count}})",
      subtitle: "Recurring and one-off cash flows",
      addButton: "Add Cash Flow",
      addButtonShort: "Add",
    },
    empty: {
      title: "No cash flow rules yet",
      description:
        "Add recurring or one-off contributions and withdrawals to model scheduled cash flows.",
      noEligibleTargetsTitle: "No eligible instruments",
      noEligibleTargetsDescription:
        "Enable Replenishable or Partial withdrawal on an instrument to add cash flow rules.",
    },
    direction: {
      contribution: "Contribution",
      contributionWithSign: "Contribution (+)",
      withdrawal: "Withdrawal",
      withdrawalWithSign: "Withdrawal (-)",
    },
    scheduleKind: {
      label: "Schedule",
      recurring: "Recurring",
      oneOff: "One-off",
    },
    cadence: {
      label: "Frequency",
      weekly: "Weekly",
      biweekly: "Biweekly",
      monthly: "Monthly",
      quarterly: "Quarterly",
      annual: "Annual",
    },
    row: {
      unnamedContribution: "Contribution",
      unnamedWithdrawal: "Withdrawal",
      scheduleLabel: "Schedule:",
      accountLabel: "Account:",
      targetMissing: "Missing target",
      targetIncompatibleContribution: "Not replenishable",
      targetIncompatibleWithdrawal: "Withdrawal blocked",
      targetMatured: "Target matured",
      scheduleOneOff: "One-off · {{date}}",
      scheduleRecurring: "{{cadence}} · from {{startDate}}",
      scheduleRecurringRange: "{{cadence}} · {{startDate}} - {{endDate}}",
      scheduleRecurringWithDay:
        "{{cadence}} (day {{day}}) · from {{startDate}}",
      scheduleRecurringRangeWithDay:
        "{{cadence}} (day {{day}}) · {{startDate}} - {{endDate}}",
      editAction: "Edit",
    },
    form: {
      addTitle: "Add Cash Flow Rule",
      editTitle: "Edit Cash Flow Rule",
      editTitleWithName: "Edit {{name}}",
      subtitle: "Changes update the live Working Draft projection immediately",
      createSubmit: "Create Rule",
      saveSubmit: "Save Changes",
      directionLabel: "Direction",
      nameLabel: "Label (optional)",
      namePlaceholder: "e.g. Monthly salary top-up",
      targetLabel: "Target instrument",
      targetPlaceholder: "Select target instrument",
      noCompatibleContributionTargets:
        "No instruments have Replenishable enabled. Enable Replenishable on an instrument to add contributions.",
      noCompatibleWithdrawalTargets:
        "No instruments have Partial withdrawal enabled. Enable Partial withdrawal on an instrument to add withdrawals.",
      targetClearedNotice:
        "Selected instrument is not eligible for this direction. Choose a compatible target.",
      amountLabel: "Amount",
      amountLabelWithCurrency: "Amount ({{currency}})",
      amountPlaceholder: "0",
      dateLabel: "Execution date",
      startDateLabel: "Start date",
      endDateLabel: "End date (optional)",
      endDatePlaceholder: "No end date",
      clearEndDate: "Clear",
      dayOfMonthLabel: "Day of month (optional, 1-31)",
      dayOfMonthPlaceholder: "Use start date day",
      dayOfMonthHelper: "Days 29-31 clamp to the last day of shorter months.",
      discard: {
        title: "Discard unsaved changes?",
        description: "Your edits to this cash flow rule have not been saved.",
        stay: "Keep editing",
        confirm: "Discard",
      },
    },
    delete: {
      button: "Delete Rule",
      title: "Delete Cash Flow Rule?",
      description:
        "Are you sure you want to remove {{name}} from your working draft?",
      confirm: "Delete",
      cancel: "Cancel",
    },
    validation: {
      amountRequired: "Enter an amount.",
      amountInvalid: "Enter a valid finite number.",
      amountNonPositive: "Amount must be greater than zero.",
      targetRequired: "Select a target instrument.",
      targetNotFound: "Selected target instrument no longer exists.",
      targetNotReplenishable:
        "Target instrument must have Replenishable enabled for contributions.",
      withdrawalNotAllowed: "Target instrument must allow partial withdrawals.",
      targetMatured:
        "Target instrument has already matured. Choose an active or planned instrument.",
      dateInvalid: "Enter a valid date (YYYY-MM-DD).",
      endDateBeforeStart: "End date cannot be earlier than start date.",
      dayOfMonthInvalid: "Enter a whole day between 1 and 31.",
    },
    toast: {
      created: "Added {{name}} to draft",
      updated: "Updated {{name}}",
      deleted: "Deleted {{name}}",
      saveFailed: "Could not save cash flow rule. Please review your inputs.",
    },
  },
} as const;
