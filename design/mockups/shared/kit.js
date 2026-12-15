(() => {
  const icon = (name, opts) => window.MitavelKit.icon(name, opts);

  const NAV_ITEMS = [
    { id: "overview", label: "Overview", iconName: "layoutGrid" },
    { id: "portfolio", label: "Portfolio", iconName: "wallet" },
    { id: "maturities", label: "Maturities", iconName: "calendarClock" },
    { id: "settings", label: "Settings", iconName: "slidersHorizontal" },
  ];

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

  const renderPreviewToolbar = () => "";

  const renderWorkingDraftBar = (opts) => {
    const compact = Boolean(opts && opts.compact);
    return `
      <div class="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="background: var(--token-warning-muted); border-color: rgba(245, 176, 65, 0.28);">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="h-2 w-2 shrink-0 rounded-full bg-warning"></span>
          <span class="text-warning shrink-0">${icon("alertTriangle", { size: 15 })}</span>
          <span class="text-xs font-medium text-foreground truncate">${compact ? "Unsaved draft changes" : "Unsaved draft changes · Live projection active"}</span>
        </div>
        <div class="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button type="button" data-action="revert-draft" class="flex h-9 sm:h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border border-white/10 sm:border-transparent px-3 py-1 text-xs font-medium text-foreground-secondary hover:bg-white/10 transition">
            ${icon("rotateCcw", { size: 13 })}
            <span>Revert</span>
          </button>
          <button type="button" data-action="save-draft" class="flex h-9 sm:h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90 transition">
            ${icon("save", { size: 13 })}
            <span>Save baseline</span>
          </button>
        </div>
      </div>
    `;
  };

  const renderMobileBottomNav = (activeTab) => {
    return `
      <nav aria-label="Primary mobile navigation" class="pointer-events-auto mx-4 mb-3 flex h-15 items-center justify-around rounded-full px-2 glass-surface">
        ${NAV_ITEMS.map((item) => {
          const active = item.id === activeTab;
          return `
            <a href="../${item.id}/index.html" ${active ? 'aria-current="page"' : ""} class="flex min-w-17 flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 no-underline transition ${active ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}">
              ${icon(item.iconName, { size: 19, strokeWidth: active ? 1.85 : 1.5 })}
              <span class="text-[10px] font-medium leading-none">${item.label}</span>
            </a>
          `;
        }).join("")}
      </nav>
    `;
  };

  const renderDesktopSidebar = (activeTab, scenario) => {
    const s = scenario || window.MitavelKit.CANONICAL_SCENARIO;
    return `
      <aside class="hidden lg:flex w-57 sticky top-0 h-screen shrink-0 flex-col justify-between border-r border-border bg-sidebar p-4">
        <div>
          <div class="mb-6 flex items-center gap-2.5 px-2 pt-1">
            <div class="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground text-sm font-bold">M</div>
            <div>
              <div class="text-sm font-bold tracking-tight text-foreground">Mitavel</div>
              <div class="text-[11px] text-muted-foreground">Portfolio Planner</div>
            </div>
          </div>
          <nav aria-label="Desktop sidebar navigation" class="space-y-1">
            ${NAV_ITEMS.map((item) => {
              const active = item.id === activeTab;
              return `
                <a href="../${item.id}/index.html" ${active ? 'aria-current="page"' : ""} class="relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-medium no-underline transition ${active ? "bg-secondary text-foreground font-semibold" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}">
                  ${active ? '<span class="absolute left-0 top-2.5 bottom-2.5 w-0.75 rounded-r-full bg-primary"></span>' : ""}
                  ${icon(item.iconName, { size: 18, strokeWidth: active ? 1.85 : 1.5 })}
                  <span>${item.label}</span>
                </a>
              `;
            }).join("")}
          </nav>
        </div>
        <div class="space-y-2.5 rounded-2xl inset-well p-3.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground" title="Simulation start date">Forecast from</span>
            <span class="tabular-nums font-medium text-foreground">${s.anchorDate}</span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground">Display</span>
            <span class="tabular-nums font-medium text-foreground">${s.displayCurrency}</span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground">Manual FX</span>
            <span class="tabular-nums font-medium text-foreground">1 USD = ${s.fxUsdToRub} RUB</span>
          </div>
        </div>
      </aside>
    `;
  };

  const renderPreviewOverlay = (opts) => {
    const options = opts || {};
    const isDraftDirty = Boolean(options.isDraftDirty);
    const isEmptyState = Boolean(options.isEmptyState);
    const expanded = Boolean(options.expanded);

    if (expanded) {
      return `
        <div class="fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-40">
          <div class="w-64 rounded-2xl p-3 glass-tooltip">
            <div class="mb-2.5 flex items-center justify-between">
              <span class="text-xs font-semibold text-foreground">Preview Controls</span>
              <button type="button" data-action="toggle-preview-overlay" class="flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/10 hover:text-foreground transition" aria-label="Close preview controls">
                ${icon("x", { size: 14 })}
              </button>
            </div>
            <div class="space-y-2">
              <button type="button" data-action="toggle-draft" class="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${isDraftDirty ? "bg-warning-muted border-warning/40 text-warning" : "bg-secondary border-border text-foreground-secondary hover:text-foreground"}">
                <span>Working Draft</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${isDraftDirty ? "bg-warning/20 text-warning" : "bg-white/10 text-muted-foreground"}">${isDraftDirty ? "Dirty" : "Saved"}</span>
              </button>
              <button type="button" data-action="toggle-empty" class="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${isEmptyState ? "bg-primary/20 border-primary/40 text-ring" : "bg-secondary border-border text-foreground-secondary hover:text-foreground"}">
                <span>Empty State</span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold ${isEmptyState ? "bg-primary/25 text-ring" : "bg-white/10 text-muted-foreground"}">${isEmptyState ? "On" : "Off"}</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    let dotClass = "bg-subtle-foreground";
    if (isDraftDirty) {
      dotClass = "bg-warning";
    } else if (isEmptyState) {
      dotClass = "bg-primary";
    }

    return `
      <div class="fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-40">
        <button type="button" data-action="toggle-preview-overlay" class="glass-tooltip flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-foreground hover:bg-white/10 transition">
          <span class="h-2 w-2 rounded-full ${dotClass}"></span>
          <span>Preview</span>
          ${isDraftDirty ? '<span class="rounded-full bg-warning-muted px-1.5 py-0.5 text-[10px] font-semibold text-warning">Draft</span>' : ""}
          ${isEmptyState ? '<span class="rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] font-semibold text-ring">Empty</span>' : ""}
        </button>
      </div>
    `;
  };

  const renderSheetModal = (opts) => {
    const options = opts || {};
    const idAttr = options.id ? `id="${options.id}"` : "";
    const closeAction = options.closeAction || "close-modal";
    const maxWidth = options.maxWidth || "sm:max-w-lg";
    return `
      <div ${idAttr} role="dialog" aria-modal="true" class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
        <div class="fixed inset-0 bg-black/70 backdrop-blur-sm" data-action="${closeAction}" data-backdrop="true"></div>
        <div class="relative z-10 flex max-h-[88vh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-[24px] sm:rounded-[24px] border border-border bg-card shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
          <div class="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div class="min-w-0">
              <h2 class="text-base font-semibold text-foreground">${options.title || ""}</h2>
              ${options.subtitle ? `<p class="mt-0.5 text-xs text-muted-foreground">${options.subtitle}</p>` : ""}
            </div>
            <button type="button" data-action="${closeAction}" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:text-foreground transition" aria-label="Close modal">
              ${icon("x", { size: 16 })}
            </button>
          </div>
          <div class="mockup-scroll flex-1 overflow-y-auto px-5 py-4">
            ${options.body || ""}
          </div>
          ${options.footer ? `<div class="shrink-0 border-t border-border bg-card/95 px-5 py-3.5">${options.footer}</div>` : ""}
        </div>
      </div>
    `;
  };

  const bindModalDismiss = (onClose) => {
    if (typeof document === "undefined" || typeof onClose !== "function") {
      return () => {};
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  };

  const renderToast = (message) => {
    if (!message) return "";
    return `
      <div class="fixed top-4 right-4 lg:top-5 lg:right-5 z-50 glass-tooltip flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-foreground">
        <span class="h-2 w-2 rounded-full bg-positive"></span>
        <span>${message}</span>
      </div>
    `;
  };

  const renderAppShell = (config) => {
    const cfg = config || {};
    const activeTab = cfg.activeTab || "overview";
    const scenario = cfg.scenario || window.MitavelKit.CANONICAL_SCENARIO;
    const content = cfg.content || "";
    const isDraftDirty = Boolean(cfg.isDraftDirty);
    const isEmptyState = Boolean(cfg.isEmptyState);
    const previewExpanded = Boolean(cfg.previewExpanded);
    const modal = cfg.modal || "";
    const toast = cfg.toast || "";

    return `
      <div class="relative flex min-h-screen w-full bg-background text-foreground">
        ${renderDesktopSidebar(activeTab, scenario)}
        <div class="relative flex-1 min-w-0 overflow-x-hidden">
          ${renderAmbientGlowSvg("ambient-glow-shell")}
          <main class="relative z-10 mx-auto w-full max-w-[1200px] px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:py-8">${content}</main>
        </div>
        <div class="fixed inset-x-0 bottom-0 z-30 pointer-events-none bg-linear-to-t from-background via-background/85 to-transparent pt-6 lg:hidden">
          ${renderMobileBottomNav(activeTab)}
        </div>
        ${renderPreviewOverlay({ isDraftDirty, isEmptyState, expanded: previewExpanded })}
        ${modal}
        ${renderToast(toast)}
      </div>
    `;
  };

  window.MitavelKit = Object.assign(window.MitavelKit || {}, {
    renderAmbientGlowSvg,
    renderPreviewToolbar,
    renderPreviewOverlay,
    renderWorkingDraftBar,
    renderMobileBottomNav,
    renderDesktopSidebar,
    renderAppShell,
    renderViewportShell: renderAppShell,
    renderSheetModal,
    bindModalDismiss,
    renderToast,
  });
})();
