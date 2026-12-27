(() => {
  const icon = (name, opts) => window.MitavelKit.icon(name, opts);

  const NAV_ITEMS = [
    { id: "overview", label: "Overview", iconName: "layoutGrid" },
    { id: "portfolio", label: "Portfolio", iconName: "wallet" },
    { id: "maturities", label: "Maturities", iconName: "calendarClock" },
    { id: "settings", label: "Settings", iconName: "slidersHorizontal" },
  ];

  const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

  const button = "inline-flex min-h-(--control) items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[13px]";
  const primary = `${button} bg-primary font-semibold text-primary-foreground hover:bg-ring`;
  const destructive = `${button} bg-destructive font-semibold text-destructive-foreground enabled:hover:brightness-110 disabled:bg-secondary disabled:text-muted-foreground`;
  const secondary = `${button} bg-secondary font-medium text-foreground-secondary hover:bg-accent hover:text-foreground`;
  const fieldButton = "field-control inline-flex shrink-0 items-center justify-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-foreground-secondary hover:text-foreground";
  const iconButton = "inline-flex size-(--control) shrink-0 items-center justify-center rounded-full text-foreground-secondary hover:bg-secondary hover:text-foreground";
  const chip = (active) => `inline-flex min-w-(--compact) items-center justify-center rounded-full px-2.5 text-xs font-semibold ${active ? "bg-chip-active text-chip-active-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`;
  const segment = (active, fill = "bg-chip-active") => active
    ? `${fill} text-chip-active-foreground`
    : "text-muted-foreground hover:text-foreground";

  const renderSelect = ({ form, field, label, value, options, selectedLabel }) => {
    const id = `${form}-${field}`;
    const renderOption = (option) => {
      const item = typeof option === "string" ? { id: option, label: option } : option;
      return `<option value="${escapeHtml(item.id)}" ${item.id === value ? "selected" : ""}>${escapeHtml(item.label)}</option>`;
    };
    return `
      <div class="min-w-0">
        <label for="${id}" class="field-label">${escapeHtml(label)}</label>
          <div class="relative">
            ${selectedLabel ? `<span aria-hidden="true" class="field-control flex items-center py-2 pl-3 pr-9 text-base wrap-anywhere lg:text-sm">${escapeHtml(selectedLabel)}</span>` : ""}
            <select id="${id}" data-${form}-field="${field}" ${selectedLabel ? 'class="absolute inset-0 h-full opacity-0"' : ""}>
            ${options.map(renderOption).join("")}
          </select>
          ${icon("chevronDown", { size: 16, className: "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" })}
        </div>
      </div>`;
  };

  const renderSwitchTrack = (checked, fill) => `
    <span aria-hidden="true" class="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition ${checked ? `border-transparent ${fill}` : "border-input bg-secondary group-hover:border-muted-foreground"}">
      <span class="size-4.5 rounded-full transition ${checked ? "translate-x-4.5 bg-primary-foreground" : "translate-x-0.5 bg-foreground"}"></span>
    </span>`;

  const formatSparkValue = (currency, value, signed = false) => {
    const decimals = currency === "USD" || !Number.isInteger(value) ? 2 : 0;
    const fmt = currency === "USD" ? window.MitavelKit.formatUsd : window.MitavelKit.formatRub;
    return fmt(value, { decimals, signed });
  };

  const renderMicroSparkline = (inst, opts) => {
    const values = inst?.sparkline;
    if (!Array.isArray(values) || values.length < 2) return "";
    const w = 44;
    const h = 18;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 1);
    const points = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * (w - 2) + 1;
        const y = h - 2 - ((v - min) / span) * (h - 4);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
    const tone = inst.trendColor || "nominal";
    const stroke = tone === "positive"
      ? "var(--token-positive)"
      : tone === "negative"
        ? "var(--token-negative)"
        : tone === "warning"
          ? "var(--token-warning)"
          : tone === "muted"
            ? "var(--token-subtle-foreground)"
            : "var(--token-chart-nominal)";
    const deltaTone = tone === "muted"
      ? "text-muted-foreground"
      : values[values.length - 1] < values[0]
        ? (tone === "warning" ? "text-warning" : "text-negative")
        : "text-positive";
    const startVal = values[0];
    const endVal = values[values.length - 1];
    const delta = endVal - startVal;
    const deltaPct = startVal > 0 ? (delta / startVal) * 100 : 0;
    const cur = inst.currency || "RUB";
    const metric = inst.sparklineMetric || "Trend";
    const period = inst.sparklinePeriod || "";
    const tooltipPos = opts?.tooltipAlign === "center-mobile"
      ? "left-1/2 -translate-x-1/2 @min-[560px]:left-auto @min-[560px]:right-0 @min-[560px]:translate-x-0"
      : "right-0";
    const ariaText = `${metric}${period ? `, ${period}` : ""}: ${formatSparkValue(cur, startVal)} to ${formatSparkValue(cur, endVal)} (${formatSparkValue(cur, delta, true)})`;

    return `
      <div class="group/spark relative inline-flex shrink-0 items-center rounded-md px-1 py-0.5 transition hover:bg-secondary/70 focus-visible:outline-2 focus-visible:outline-ring" tabindex="0" role="img" aria-label="${escapeHtml(ariaText)}">
        <svg viewBox="0 0 ${w} ${h}" class="h-4.5 w-11 shrink-0" aria-hidden="true">
          <polyline fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
        </svg>
        <div role="tooltip" class="pointer-events-none invisible absolute ${tooltipPos} bottom-full z-30 mb-2 w-max max-w-60 translate-y-1 rounded-xl border border-glass-border bg-glass-tooltip px-3 py-2 text-left text-xs opacity-0 shadow-lg transition duration-150 group-hover/spark:visible group-hover/spark:translate-y-0 group-hover/spark:opacity-100 group-focus-visible/spark:visible group-focus-visible/spark:translate-y-0 group-focus-visible/spark:opacity-100">
          <div class="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
            <span>${escapeHtml(metric)}</span>
            ${period ? `<span class="shrink-0 text-subtle-foreground">${escapeHtml(period)}</span>` : ""}
          </div>
          <div class="figure mt-1 text-xs text-foreground tabular-nums">${formatSparkValue(cur, startVal)} -> ${formatSparkValue(cur, endVal)}</div>
          <div class="mt-0.5 text-[11px] font-semibold tabular-nums ${deltaTone}">${formatSparkValue(cur, delta, true)} (${window.MitavelKit.formatSignedPct(deltaPct, 1)})</div>
          ${inst.sparklineNote ? `<div class="mt-1 border-t border-border-subtle pt-1 text-[11px] text-muted-foreground">${escapeHtml(inst.sparklineNote)}</div>` : ""}
        </div>
      </div>`;
  };

  const renderWorkingDraftBar = ({ compact } = {}) => `
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/20 bg-warning-muted px-3 py-3 text-[13px] sm:px-4">
      <div class="flex items-start gap-2 text-warning">
        ${icon("alertTriangle", { size: 17, className: "mt-0.5 shrink-0" })}
        <div class="flex flex-col gap-x-3 gap-y-0.5 sm:flex-row sm:items-baseline">
          <strong class="font-semibold">Unsaved draft changes</strong>
          ${compact ? "" : '<span class="text-xs text-foreground-secondary">Live projection active</span>'}
        </div>
      </div>
      <div class="grid w-full grid-cols-[1fr_auto] gap-2 sm:flex sm:w-auto">
        <button type="button" data-action="revert-draft" class="${secondary}">${icon("rotateCcw", { size: 15 })} Revert</button>
        <button type="button" data-action="save-draft" class="${button} bg-chip-active font-semibold text-chip-active-foreground hover:bg-foreground">${icon("save", { size: 15 })} Save baseline</button>
      </div>
    </div>`;

  const renderNav = (activeTab, mobile) => `
    <nav aria-label="${mobile ? "Primary mobile" : "Desktop sidebar"} navigation" class="${mobile
      ? 'dock fixed left-2 right-15 bottom-[calc(10px+env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-md grid-cols-4 rounded-[26px] bg-glass-surface p-1 sm:left-15 lg:hidden'
      : 'flex flex-col gap-1.5'}">
      ${NAV_ITEMS.map(({ id, iconName, label }) => `
        <a href="../${id}/index.html" ${id === activeTab ? 'aria-current="page"' : ""}
          class="flex min-h-13 flex-col items-center justify-center gap-1 rounded-[22px] text-[11px] font-medium lg:rounded-2xl lg:min-h-15 lg:gap-1.5 lg:text-xs ${id === activeTab
            ? "bg-hero-action text-ring"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"}">
          ${icon(iconName, { size: 20, strokeWidth: id === activeTab ? 2 : 1.65 })}
          <span>${label}</span>
        </a>`).join("")}
    </nav>`;

  const renderSidebar = (activeTab) => `
    <aside class="sticky top-0 hidden h-dvh w-24 shrink-0 flex-col overflow-y-auto border-r border-border-subtle px-2 py-6 lg:flex">
      <div class="mb-9 flex flex-col items-center gap-1 text-[15px] font-semibold tracking-tight">
        <svg width="36" height="31" viewBox="0 0 42 36" fill="none" aria-hidden="true">
          <path d="M1 30 12 5h8L9 30Z" fill="var(--token-primary)"/>
          <path d="M14 30 25 5h8L22 30Z" fill="var(--token-ring)"/>
          <path d="m27 30 7-16 7 16Z" fill="var(--token-primary)"/>
        </svg>
        Mitavel
      </div>
      ${renderNav(activeTab, false)}
    </aside>`;

  const renderHeader = ({ title, subtitle, actions, scenario }) => `
    <header class="mb-6 flex flex-wrap items-center justify-between gap-3 lg:mb-8">
      <div class="min-w-0 flex-1">
        <h1>${title}</h1>
        <p class="mt-1 text-xs text-muted-foreground sm:text-[13px]">${subtitle}</p>
      </div>
      <dl class="mr-2 hidden gap-5 border-r border-border pr-5 text-xs xl:flex">
        <div><dt class="text-subtle-foreground">Forecast from</dt><dd class="mt-1 font-medium">${scenario.anchorDate}</dd></div>
        <div><dt class="text-subtle-foreground">Display</dt><dd class="mt-1 font-medium">${scenario.displayCurrency}</dd></div>
        <div><dt class="text-subtle-foreground">Manual FX</dt><dd class="mt-1 font-medium">1 USD = ${scenario.fxUsdToRub} RUB</dd></div>
      </dl>
      <div class="flex items-center gap-2">${actions}</div>
      <div class="hidden w-full flex-wrap gap-5 text-xs text-muted-foreground lg:flex xl:hidden">
        <span>Forecast from ${scenario.anchorDate}</span><span>Display ${scenario.displayCurrency}</span><span>Manual FX 1 USD = ${scenario.fxUsdToRub} RUB</span>
      </div>
    </header>`;

  const renderPreviewOverlay = (opts) => {
    const options = opts || {};
    const isDraftDirty = Boolean(options.isDraftDirty);
    const isEmptyState = Boolean(options.isEmptyState);
    const expanded = Boolean(options.expanded);
    const position = "fixed right-2 bottom-[calc(18px+env(safe-area-inset-bottom))] z-40 lg:right-auto lg:bottom-4 lg:left-2";

    if (expanded) {
      return `
        <div data-preview class="${position}">
          <div class="max-h-[calc(100dvh-100px-env(safe-area-inset-bottom))] mb-14 w-60 overflow-y-auto lg:mb-0 rounded-xl border border-glass-border bg-glass-tooltip p-3" role="group" aria-label="Preview Controls">
            <div class="mb-2.5 flex items-center justify-between">
              <span class="text-xs font-semibold text-foreground">Preview Controls</span>
              <button type="button" data-action="toggle-preview-overlay" class="${iconButton}" aria-expanded="true" aria-label="Close preview controls">
                ${icon("x", { size: 14 })}
              </button>
            </div>
            <div class="space-y-2">
              <button type="button" data-action="toggle-draft" aria-pressed="${isDraftDirty}" class="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${isDraftDirty ? "bg-warning-muted border-warning/40 text-warning" : "bg-secondary border-border text-foreground-secondary hover:text-foreground"}">
                <span>Working Draft</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${isDraftDirty ? "bg-warning/20 text-warning" : "bg-white/10 text-muted-foreground"}">${isDraftDirty ? "Dirty" : "Saved"}</span>
              </button>
              <button type="button" data-action="toggle-empty" aria-pressed="${isEmptyState}" class="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${isEmptyState ? "bg-primary/20 border-primary/40 text-ring" : "bg-secondary border-border text-foreground-secondary hover:text-foreground"}">
                <span>Empty State</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${isEmptyState ? "bg-primary text-primary-foreground" : "bg-white/10 text-muted-foreground"}">${isEmptyState ? "On" : "Off"}</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const label = ["Preview", isDraftDirty && "Draft", isEmptyState && "Empty"].filter(Boolean).join(" · ");
    return `
      <div data-preview class="${position}">
        <button type="button" data-action="toggle-preview-overlay" aria-label="${label}" title="${label}" aria-expanded="false"
          class="dock relative flex size-(--compact) items-center justify-center rounded-full bg-glass-surface text-xs font-medium text-muted-foreground hover:text-foreground lg:w-20">
          <span class="flex items-center justify-center gap-1">
            ${icon("layers", { size: 14 })}
            <span class="hidden lg:inline">Preview</span>
          </span>
          <span class="absolute top-0 right-1 flex gap-0.5">
            ${isDraftDirty ? '<span class="size-1.5 rounded-full bg-warning"></span>' : ""}
            ${isEmptyState ? '<span class="size-1.5 rounded-full bg-primary"></span>' : ""}
          </span>
        </button>
      </div>
    `;
  };

  const renderSheetModal = ({ id, title, subtitle, closeAction = "close-modal", maxWidth = "sm:max-w-lg", body, footer }) => `
    <dialog class="fixed inset-0 h-dvh max-h-none w-full max-w-none items-end justify-center bg-transparent text-popover-foreground open:flex lg:items-center lg:p-6" id="${id}" aria-labelledby="sheet-title" ${subtitle ? 'aria-describedby="sheet-subtitle"' : ""}>
      <div class="absolute inset-0" data-action="${closeAction}" data-backdrop="true"></div>
      <div class="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-glass-border bg-popover pb-safe lg:rounded-[20px] ${maxWidth}">
        <div class="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle px-5 py-4 sm:px-6 sm:py-5">
          <div class="min-w-0">
            <h2 id="sheet-title">${escapeHtml(title)}</h2>
            ${subtitle ? `<p id="sheet-subtitle" class="mt-1.5 text-[13px] leading-snug wrap-anywhere text-muted-foreground">${escapeHtml(subtitle)}</p>` : ""}
          </div>
          <button type="button" data-action="${closeAction}" class="${iconButton} bg-glass-control" aria-label="Close modal">${icon("x", { size: 19 })}</button>
        </div>
        <div data-sheet-body class="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">${body}</div>
        ${footer ? `<div data-sheet-actions class="grid shrink-0 grid-cols-[2fr_3fr] justify-end gap-2.5 border-t border-border-subtle px-5 py-3 sm:flex sm:px-6 sm:py-4">${footer}</div>` : ""}
      </div>
    </dialog>`;

  const bindModalDismiss = (onClose) => {
    document.addEventListener("cancel", (event) => {
      if (event.target.matches("#app dialog")) {
        event.preventDefault();
        onClose();
      }
    }, true);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !document.querySelector("dialog")) {
        document.querySelector('[data-preview] [aria-expanded="true"]')?.click();
      }
    });
  };

  const renderAppShell = (config) => {
    const { activeTab, content, modal, toast } = config;
    return `
      <div class="flex min-h-dvh">
        ${renderSidebar(activeTab)}
        <main class="mx-auto w-full max-w-360 min-w-0 px-(--gutter) pt-[calc(18px+env(safe-area-inset-top))] pb-[calc(104px+env(safe-area-inset-bottom))] lg:pt-7 lg:pb-16">${content}</main>
        <div class="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(94px+env(safe-area-inset-bottom))] bg-linear-to-t from-background via-background/80 to-transparent lg:hidden"></div>
        ${renderNav(activeTab, true)}
        ${renderPreviewOverlay({ ...config, expanded: config.previewExpanded })}
        ${modal}
        ${toast ? `<div class="fixed left-1/2 top-safe-offset-4 z-50 w-max max-w-[90%] -translate-x-1/2 rounded-xl px-4 py-3 text-[13px] wrap-anywhere border border-glass-border bg-glass-tooltip" role="status">${escapeHtml(toast)}</div>` : ""}
      </div>`;
  };

  // templates are replaced on each edit. keep the current control and sheet position.
  const focusSelector = (element) => {
    if (!element || element === document.body) return null;
    if (element.id) return "#" + CSS.escape(element.id);
    const attrs = [...element.attributes].filter(({ name }) => name.startsWith("data-"));
    if (!attrs.length) return null;
    return element.localName + attrs.map(({ name, value }) =>
      `[${name}="${CSS.escape(value)}"]`).join("");
  };

  const animate = (element, transform) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.animate([{ opacity: 0.65, transform }, { opacity: 1, transform: "none" }], {
      duration: 180, easing: "cubic-bezier(.2,.8,.2,1)",
    });
  };

  let opener = null;
  const mountApp = (root, config) => {
    const firstRender = !root.querySelector("main");
    const previous = root.querySelector("dialog");
    const active = document.activeElement;
    const scrollTop = previous?.querySelector("[data-sheet-body]").scrollTop || 0;
    const selected = active?.getAttribute("aria-pressed");
    const selection = active?.selectionStart;
    const selectionEnd = active?.selectionEnd;
    const inputScroll = active?.scrollTop;
    let selector = focusSelector(active);
    if (!previous && config.modal) {
      opener = selector;
      root.style.setProperty("--scrollbar-width", `${window.innerWidth - document.documentElement.clientWidth}px`);
    }
    if (previous && !config.modal) selector = opener;
    root.innerHTML = renderAppShell(config);
    if (firstRender) animate(root.querySelector("main"), "translateY(4px)");
    const dialog = root.querySelector("dialog");
    if (dialog) {
      if (!previous) animate(dialog.lastElementChild, "translateY(18px)");
      dialog.showModal();
      dialog.querySelector("[data-sheet-body]").scrollTop = scrollTop;
    }
    const scope = dialog || root;
    const target = selector && [...scope.querySelectorAll(selector)]
      .find((el) => el.getClientRects().length);
    if (target) {
      target.focus({ preventScroll: true });
      if (selected === "false" && target.getAttribute("aria-pressed") === "true") {
        animate(target, "scale(.96)");
      }
      if (typeof selection === "number") {
        target.setSelectionRange?.(selection, selectionEnd);
        target.scrollTop = inputScroll;
      }
    }
  };

  window.MitavelKit = Object.assign(window.MitavelKit || {}, {
    escapeHtml,
    primary,
    destructive,
    segment,
    secondary,
    fieldButton,
    chip,
    iconButton,
    renderHeader,
    renderSelect,
    renderSwitchTrack,
    renderMicroSparkline,
    renderWorkingDraftBar,
    mountApp,
    renderSheetModal,
    bindModalDismiss,
  });
})();
