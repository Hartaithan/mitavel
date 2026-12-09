(() => {
  const ICONS = {
    layoutGrid:
      '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    wallet:
      '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    calendarClock:
      '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/>',
    slidersHorizontal:
      '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    arrowLeftRight:
      '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    sliders:
      '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    refreshCw:
      '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    percent:
      '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    trendingDown:
      '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
    receipt:
      '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    alertTriangle:
      '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    rotateCcw:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    smartphone:
      '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    monitor:
      '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    landmark:
      '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    piggyBank:
      '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/>',
    dollarSign:
      '<line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    arrowUpRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    arrowDownRight: '<path d="m7 7 10 10"/><path d="M17 7v10H7"/>',
  };

  const icon = (name, opts) => {
    const options = opts || {};
    const size = options.size || 20;
    const strokeWidth = options.strokeWidth || 1.75;
    const cls = options.className || "";
    const paths = ICONS[name] || ICONS.layoutGrid;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true">${paths}</svg>`;
  };

  const CANONICAL_SCENARIO = {
    anchorDate: "2026-10-01",
    displayCurrency: "RUB",
    fxUsdToRub: 90,
    monthlyExpensesRub: 55000,
    currentTotalRub: 4500000,
    baseMonthlyIncomeRub: 44446,
    avgYieldPct: 11.85,
    taxDragRatio: 0.11,
    inflationAnnualRate: 0.068,
    instruments: [
      {
        id: "bank-a",
        code: "BA",
        name: "Bank A Deposit",
        kind: "deposit",
        kindLabel: "Term Deposit",
        ratePct: 12.5,
        maturityDate: "Apr 30, 2027",
        routingLabel: "Interest -> Bank E",
        balanceLabel: "1,000,000 RUB",
        balanceRub: 1000000,
        sharePct: 22.2,
        monthlyYieldRub: 10417,
        sparkline: [42, 42, 43, 44, 45, 45, 46, 46],
        trendColor: "nominal",
        icon: "landmark",
      },
      {
        id: "bank-b",
        code: "BB",
        name: "Bank B Deposit",
        kind: "deposit",
        kindLabel: "Term Deposit",
        ratePct: 13.0,
        maturityDate: "May 15, 2027",
        routingLabel: "Interest -> Bank E",
        balanceLabel: "1,000,000 RUB",
        balanceRub: 1000000,
        sharePct: 22.2,
        monthlyYieldRub: 10833,
        sparkline: [40, 41, 43, 44, 46, 47, 48, 49],
        trendColor: "nominal",
        icon: "landmark",
      },
      {
        id: "bank-c",
        code: "BC",
        name: "Bank C Deposit",
        kind: "deposit",
        kindLabel: "Rollover planned",
        ratePct: 13.2,
        maturityDate: "Dec 31, 2026",
        routingLabel: "Rollover 10.5% (9M)",
        balanceLabel: "1,000,000 RUB",
        balanceRub: 1000000,
        sharePct: 22.2,
        monthlyYieldRub: 11000,
        sparkline: [52, 52, 51, 38, 38, 39, 39, 39],
        trendColor: "negative",
        icon: "refreshCw",
      },
      {
        id: "bank-d",
        code: "BD",
        name: "Bank D Deposit",
        kind: "deposit",
        kindLabel: "Term Deposit",
        ratePct: 12.0,
        maturityDate: "Nov 10, 2027",
        routingLabel: "Interest -> Bank E",
        balanceLabel: "1,000,000 RUB",
        balanceRub: 1000000,
        sharePct: 22.2,
        monthlyYieldRub: 10000,
        sparkline: [36, 36, 37, 38, 38, 39, 40, 40],
        trendColor: "nominal",
        icon: "landmark",
      },
      {
        id: "bank-e",
        code: "BE",
        name: "Bank E Savings Account",
        kind: "savings",
        kindLabel: "Perpetual · Daily",
        ratePct: 12.2,
        maturityDate: "Perpetual",
        routingLabel: "Self-compounding hub",
        balanceLabel: "50,000 RUB",
        balanceRub: 50000,
        sharePct: 1.1,
        monthlyYieldRub: 508,
        sparkline: [12, 18, 26, 36, 48, 62, 78, 96],
        trendColor: "positive",
        icon: "piggyBank",
      },
      {
        id: "bank-f",
        code: "BF",
        name: "Bank F USD Deposit",
        kind: "deposit",
        kindLabel: "USD · FX 90 RUB",
        ratePct: 4.5,
        maturityDate: "Jun 30, 2027",
        routingLabel: "Self-compounding",
        balanceLabel: "$5,000.00",
        balanceRub: 450000,
        sharePct: 10.0,
        monthlyYieldRub: 1688,
        sparkline: [24, 25, 27, 29, 31, 33, 35, 37],
        trendColor: "positive",
        icon: "dollarSign",
      },
    ],
    maturities: [
      {
        id: "mat-c",
        bank: "Bank C Deposit",
        date: "Dec 31, 2026",
        principal: "1,000,000 RUB",
        action: "Rollover to 10.5% (9M)",
        deltaMonthlyRub: -2250,
        severity: "warning",
      },
      {
        id: "mat-a",
        bank: "Bank A Deposit",
        date: "Apr 30, 2027",
        principal: "1,000,000 RUB",
        action: "Withdraw / Leave idle",
        deltaMonthlyRub: -10417,
        severity: "negative",
      },
      {
        id: "mat-b",
        bank: "Bank B Deposit",
        date: "May 15, 2027",
        principal: "1,000,000 RUB",
        action: "Withdraw / Leave idle",
        deltaMonthlyRub: -10833,
        severity: "negative",
      },
      {
        id: "mat-f",
        bank: "Bank F USD Deposit",
        date: "Jun 30, 2027",
        principal: "$5,000.00",
        action: "Withdraw / Leave idle",
        deltaMonthlyRub: -1688,
        severity: "warning",
      },
    ],
    horizons: {
      "1Y": {
        label: "1Y",
        rangeLabel: "Oct 2026 - Oct 2027",
        endLabel: "Oct 2027",
        peakLabel: "Dec 2026",
        idleAtEndRub: 3465400,
        idleNote:
          "3.47M RUB matures to idle (0%) by Sep 2027 without rollovers",
        series: [
          {
            label: "Oct 26",
            nominalCapital: 4500000,
            monthlyNominal: 44446,
            pulse: 0.32,
            event: "Start (6 active)",
          },
          {
            label: "Dec 26",
            nominalCapital: 4634000,
            monthlyNominal: 45776,
            pulse: 0.78,
            event: "Peak · Bank C rolls to 10.5%",
          },
          {
            label: "Feb 27",
            nominalCapital: 4722500,
            monthlyNominal: 44380,
            pulse: 0.42,
            event: "Interest routed to Bank E",
          },
          {
            label: "Apr 27",
            nominalCapital: 4814000,
            monthlyNominal: 45312,
            pulse: 0.94,
            event: "Bank A matures -> idle",
          },
          {
            label: "Jul 27",
            nominalCapital: 4895400,
            monthlyNominal: 23120,
            pulse: 0.9,
            event: "Bank B & F mature -> idle",
          },
          {
            label: "Sep 27",
            nominalCapital: 4943800,
            monthlyNominal: 23590,
            pulse: 0.82,
            event: "Bank C rollover matures",
          },
          {
            label: "Oct 27",
            nominalCapital: 4960400,
            monthlyNominal: 15030,
            pulse: 0.5,
            event: "Only Bank D + Bank E active",
          },
        ],
      },
      "18M": {
        label: "18M",
        rangeLabel: "Oct 2026 - Apr 2028",
        endLabel: "Apr 2028",
        peakLabel: "Dec 2026",
        idleAtEndRub: 4465400,
        idleNote:
          "4.47M RUB matures to idle (0%) by Nov 2027 - only perpetual Bank E compounds after",
        series: [
          {
            label: "Oct 26",
            nominalCapital: 4500000,
            monthlyNominal: 44446,
            pulse: 0.34,
            event: "Start (6 active)",
          },
          {
            label: "Dec 26",
            nominalCapital: 4634000,
            monthlyNominal: 45776,
            pulse: 0.78,
            event: "Peak · Bank C rolls to 10.5%",
          },
          {
            label: "Apr 27",
            nominalCapital: 4814000,
            monthlyNominal: 45312,
            pulse: 0.94,
            event: "Bank A matures -> idle",
          },
          {
            label: "Jul 27",
            nominalCapital: 4895400,
            monthlyNominal: 23120,
            pulse: 0.88,
            event: "Bank B & F mature -> idle",
          },
          {
            label: "Oct 27",
            nominalCapital: 4960400,
            monthlyNominal: 15030,
            pulse: 0.82,
            event: "Bank C rollover ends",
          },
          {
            label: "Jan 28",
            nominalCapital: 4990800,
            monthlyNominal: 5340,
            pulse: 0.76,
            event: "Bank D ended · Bank E only",
          },
          {
            label: "Apr 28",
            nominalCapital: 5007400,
            monthlyNominal: 5510,
            pulse: 0.42,
            event: "18M end (Bank E only)",
          },
        ],
      },
      "3Y": {
        label: "3Y",
        rangeLabel: "Oct 2026 - Oct 2029",
        endLabel: "Oct 2029",
        peakLabel: "Dec 2026",
        idleAtEndRub: 4465400,
        idleNote:
          "4.47M RUB sits idle (0%) after Nov 2027 - only perpetual Bank E compounds through 2029",
        series: [
          {
            label: "Oct 26",
            nominalCapital: 4500000,
            monthlyNominal: 44446,
            pulse: 0.34,
            event: "Start (6 active)",
          },
          {
            label: "Dec 26",
            nominalCapital: 4634000,
            monthlyNominal: 45776,
            pulse: 0.78,
            event: "Peak · Bank C rolls to 10.5%",
          },
          {
            label: "Jul 27",
            nominalCapital: 4895400,
            monthlyNominal: 23120,
            pulse: 0.9,
            event: "Bank A, B, F matured -> idle",
          },
          {
            label: "Apr 28",
            nominalCapital: 5007400,
            monthlyNominal: 5510,
            pulse: 0.72,
            event: "Only perpetual Bank E active",
          },
          {
            label: "Oct 28",
            nominalCapital: 5041200,
            monthlyNominal: 5850,
            pulse: 0.38,
            event: "Bank E compounds (12.2%)",
          },
          {
            label: "Apr 29",
            nominalCapital: 5077200,
            monthlyNominal: 6220,
            pulse: 0.4,
            event: "Bank E compounds (12.2%)",
          },
          {
            label: "Oct 29",
            nominalCapital: 5115400,
            monthlyNominal: 6610,
            pulse: 0.44,
            event: "3Y end (Bank E only)",
          },
        ],
      },
      "5Y": {
        label: "5Y",
        rangeLabel: "Oct 2026 - Oct 2031",
        endLabel: "Oct 2031",
        peakLabel: "Dec 2026",
        idleAtEndRub: 4465400,
        idleNote:
          "No auto-rollover assumed: 4.47M RUB sits idle (0%) after Nov 2027; growth comes only from perpetual Bank E",
        series: [
          {
            label: "Oct 26",
            nominalCapital: 4500000,
            monthlyNominal: 44446,
            pulse: 0.34,
            event: "Start (6 active)",
          },
          {
            label: "Dec 26",
            nominalCapital: 4634000,
            monthlyNominal: 45776,
            pulse: 0.78,
            event: "Peak · Bank C rolls to 10.5%",
          },
          {
            label: "Oct 27",
            nominalCapital: 4960400,
            monthlyNominal: 15030,
            pulse: 0.9,
            event: "4 deposits matured -> idle",
          },
          {
            label: "Oct 28",
            nominalCapital: 5041200,
            monthlyNominal: 5850,
            pulse: 0.7,
            event: "Only perpetual Bank E active",
          },
          {
            label: "Oct 29",
            nominalCapital: 5115400,
            monthlyNominal: 6610,
            pulse: 0.4,
            event: "Bank E compounds (12.2%)",
          },
          {
            label: "Oct 30",
            nominalCapital: 5199600,
            monthlyNominal: 7470,
            pulse: 0.44,
            event: "Bank E compounds (12.2%)",
          },
          {
            label: "Oct 31",
            nominalCapital: 5294400,
            monthlyNominal: 8430,
            pulse: 0.48,
            event: "5Y end (Bank E only)",
          },
        ],
      },
    },
  };

  const formatRubParts = (value) => {
    const abs = Math.abs(value);
    const fixed = abs.toFixed(2);
    const parts = fixed.split(".");
    const intFormatted = Number(parts[0]).toLocaleString("en-US");
    return {
      sign: value < 0 ? "-" : "",
      integer: intFormatted,
      decimal: `.${parts[1]}`,
    };
  };

  const formatRub = (value, opts) => {
    const options = opts || {};
    const decimals = options.decimals === undefined ? 0 : options.decimals;
    const sign = options.signed && value > 0 ? "+" : value < 0 ? "-" : "";
    const abs = Math.abs(value);
    const formatted = abs.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${sign}${formatted} RUB`;
  };

  const formatCompactRub = (value) => {
    const sign = value < 0 ? "-" : "";
    const abs = Math.abs(value);
    if (abs >= 1000000) {
      return `${sign}${(abs / 1000000).toFixed(2)}M`;
    }
    if (abs >= 1000) {
      return `${sign}${(abs / 1000).toFixed(1)}k`;
    }
    return `${sign}${Math.round(abs)}`;
  };

  const renderAmbientGlowSvg = (id) => {
    const gradId = id || "mitavel-ambient-glow";
    return `
      <svg class="pointer-events-none absolute inset-x-0 top-0 h-85 w-full" viewBox="0 0 800 340" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${gradId}" cx="50%" cy="0%" r="68%">
            <stop offset="0%" stop-color="var(--token-glow-core)" stop-opacity="0.34" />
            <stop offset="36%" stop-color="var(--token-glow-mid)" stop-opacity="0.16" />
            <stop offset="68%" stop-color="var(--token-glow-outer)" stop-opacity="0.06" />
            <stop offset="100%" stop-color="var(--token-background)" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="800" height="340" fill="url(#${gradId})" />
      </svg>
    `;
  };

  const renderPreviewToolbar = (config) => {
    const viewport = config.viewport || "mobile";
    const isDraftDirty = Boolean(config.isDraftDirty);
    const title = config.screenTitle || "Overview";
    return `
      <header class="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div class="mx-auto flex max-w-360 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div class="flex items-center gap-3">
            <div class="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-sm">M</div>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-foreground">Mitavel Design Mockup</span>
                <span class="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">${title}</span>
              </div>
              <p class="text-[11px] text-muted-foreground">Nocturnal Cobalt · Canonical Scenario (Bank A-F, RUB/USD)</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex items-center rounded-full bg-secondary p-1 border border-border">
              <button type="button" data-action="set-viewport" data-value="mobile" class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${viewport === "mobile" ? "chip-active" : "text-muted-foreground hover:text-foreground"}">
                ${icon("smartphone", { size: 14 })}
                <span>Mobile (390px)</span>
              </button>
              <button type="button" data-action="set-viewport" data-value="desktop" class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${viewport === "desktop" ? "chip-active" : "text-muted-foreground hover:text-foreground"}">
                ${icon("monitor", { size: 14 })}
                <span>Desktop Web (1280px)</span>
              </button>
            </div>
            <button type="button" data-action="toggle-draft" class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition ${isDraftDirty ? "bg-warning-muted border-warning/40 text-warning" : "bg-secondary border-border text-muted-foreground hover:text-foreground"}">
              <span class="h-2 w-2 rounded-full ${isDraftDirty ? "bg-warning" : "bg-subtle-foreground"}"></span>
              <span>Working Draft: ${isDraftDirty ? "Dirty" : "Saved"}</span>
            </button>
          </div>
        </div>
      </header>
    `;
  };

  const renderWorkingDraftBar = (opts) => {
    const compact = Boolean(opts && opts.compact);
    return `
      <div class="rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5" style="background: var(--token-warning-muted); border-color: rgba(245, 176, 65, 0.28);">
        <div class="flex items-center gap-2 min-w-0">
          <span class="h-2 w-2 shrink-0 rounded-full bg-warning"></span>
          <span class="text-warning shrink-0">${icon("alertTriangle", { size: 15 })}</span>
          <span class="text-xs font-medium text-foreground truncate">${compact ? "Unsaved draft changes" : "Unsaved draft changes · Live projection active"}</span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-action="revert-draft" class="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-foreground-secondary hover:bg-white/10 transition">
            ${icon("rotateCcw", { size: 13 })}
            <span>Revert</span>
          </button>
          <button type="button" data-action="save-draft" class="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90 transition">
            ${icon("save", { size: 13 })}
            <span>Save baseline</span>
          </button>
        </div>
      </div>
    `;
  };

  const renderMobileBottomNav = (activeTab) => {
    const items = [
      { id: "overview", label: "Overview", iconName: "layoutGrid" },
      { id: "portfolio", label: "Portfolio", iconName: "wallet" },
      { id: "maturities", label: "Maturities", iconName: "calendarClock" },
      { id: "settings", label: "Settings", iconName: "slidersHorizontal" },
    ];
    return `
      <nav aria-label="Primary mobile navigation" class="pointer-events-auto mx-4 mb-3 flex h-15 items-center justify-around rounded-full px-2 glass-surface">
        ${items
          .map((item) => {
            const active = item.id === activeTab;
            return `
              <button type="button" class="flex min-w-17 flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 transition ${active ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}">
                ${icon(item.iconName, { size: 19, strokeWidth: active ? 1.85 : 1.5 })}
                <span class="text-[10px] font-medium leading-none">${item.label}</span>
              </button>
            `;
          })
          .join("")}
      </nav>
    `;
  };

  const renderDesktopSidebar = (activeTab, scenario) => {
    const items = [
      { id: "overview", label: "Overview", iconName: "layoutGrid" },
      { id: "portfolio", label: "Portfolio", iconName: "wallet" },
      { id: "maturities", label: "Maturities", iconName: "calendarClock" },
      { id: "settings", label: "Settings", iconName: "slidersHorizontal" },
    ];
    return `
      <aside class="flex w-57 shrink-0 flex-col justify-between border-r border-border bg-sidebar p-4">
        <div>
          <div class="mb-6 flex items-center gap-2.5 px-2 pt-1">
            <div class="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground text-sm font-bold">M</div>
            <div>
              <div class="text-sm font-bold tracking-tight text-foreground">Mitavel</div>
              <div class="text-[11px] text-muted-foreground">Portfolio Planner</div>
            </div>
          </div>
          <nav aria-label="Desktop sidebar navigation" class="space-y-1">
            ${items
              .map((item) => {
                const active = item.id === activeTab;
                return `
                  <button type="button" class="relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-medium transition ${active ? "bg-secondary text-foreground font-semibold" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}">
                    ${active ? '<span class="absolute left-0 top-2.5 bottom-2.5 w-0.75 rounded-r-full bg-primary"></span>' : ""}
                    ${icon(item.iconName, { size: 18, strokeWidth: active ? 1.85 : 1.5 })}
                    <span>${item.label}</span>
                  </button>
                `;
              })
              .join("")}
          </nav>
        </div>
        <div class="space-y-2.5 rounded-2xl inset-well p-3.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground" title="Simulation start date">Forecast from</span>
            <span class="tabular-nums font-medium text-foreground">${scenario.anchorDate}</span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground">Display</span>
            <span class="tabular-nums font-medium text-foreground">${scenario.displayCurrency}</span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground">Manual FX</span>
            <span class="tabular-nums font-medium text-foreground">1 USD = ${scenario.fxUsdToRub} RUB</span>
          </div>
        </div>
      </aside>
    `;
  };

  const renderViewportShell = (config) => {
    const viewport = config.viewport || "mobile";
    const activeTab = config.activeTab || "overview";
    const scenario = config.scenario || CANONICAL_SCENARIO;
    const content = config.content || "";

    if (viewport === "mobile") {
      return `
        <div class="mx-auto my-6 flex justify-center px-3">
          <div class="relative flex h-211 w-97.5 flex-col overflow-hidden rounded-[44px] border border-white/15 bg-background shadow-[0_32px_90px_rgba(0,0,0,0.75)]">
            ${renderAmbientGlowSvg("ambient-glow-mobile")}
            <div class="relative z-10 flex items-center justify-between px-7 pt-3.5 pb-2 text-[11px] font-semibold text-foreground tabular-nums">
              <span>9:41</span>
              <div class="h-5 w-24 rounded-full bg-black/80 border border-white/10"></div>
              <span>5G · 100%</span>
            </div>
            <div class="mockup-scroll relative z-10 flex-1 overflow-y-auto px-4 pb-24 pt-1">
              ${content}
            </div>
            <div class="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-background via-background/85 to-transparent pt-6">
              ${renderMobileBottomNav(activeTab)}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="mx-auto my-6 max-w-330 px-4">
        <div class="relative flex min-h-205 overflow-hidden rounded-[28px] border border-border bg-background shadow-[0_32px_90px_rgba(0,0,0,0.65)]">
          ${renderDesktopSidebar(activeTab, scenario)}
          <div class="relative flex-1 overflow-x-hidden">
            ${renderAmbientGlowSvg("ambient-glow-desktop")}
            <main class="relative z-10 mx-auto max-w-300 p-6 lg:p-7">
              ${content}
            </main>
          </div>
        </div>
      </div>
    `;
  };

  window.MitavelKit = {
    CANONICAL_SCENARIO,
    icon,
    formatRubParts,
    formatRub,
    formatCompactRub,
    renderAmbientGlowSvg,
    renderPreviewToolbar,
    renderWorkingDraftBar,
    renderMobileBottomNav,
    renderDesktopSidebar,
    renderViewportShell,
  };
})();
