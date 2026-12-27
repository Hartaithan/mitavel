(() => {
  const boot = document.createElement("style");
  boot.textContent = `
    html { background: var(--token-background); }
    .skeleton { margin: 6vw; max-width: 1120px; }
    .skeleton div { height: 48px; width: 35%; background: var(--token-card); border-radius: 12px; margin-bottom: 24px; }
    .skeleton div:nth-child(2) { width: 55%; height: 90px; }
    .skeleton div:last-child { width: 100%; height: 38vh; }
    @media (prefers-reduced-motion: no-preference) {
      .skeleton { animation: pulse-loading 900ms ease-in-out infinite alternate; }
      @keyframes pulse-loading { to { opacity: .48; } }
    }
  `;
  document.head.appendChild(boot);

  const FALLBACK_TOKEN_NAMES = [
    "background",
    "sidebar",
    "surface-inset",
    "card",
    "card-foreground",
    "popover",
    "popover-foreground",
    "secondary",
    "secondary-foreground",
    "muted",
    "muted-foreground",
    "accent",
    "accent-foreground",
    "border",
    "border-subtle",
    "input",
    "foreground",
    "foreground-secondary",
    "subtle-foreground",
    "primary",
    "primary-foreground",
    "ring",
    "chip-active",
    "chip-active-foreground",
    "glow-core",
    "glow-mid",
    "glow-outer",
    "hero-start",
    "hero-mid",
    "hero-end",
    "hero-border",
    "hero-action",
    "hero-action-border",
    "hero-decimal",
    "glass-surface",
    "glass-surface-native",
    "glass-border",
    "glass-control",
    "glass-tooltip",
    "positive",
    "positive-muted",
    "destructive",
    "destructive-foreground",
    "negative",
    "negative-muted",
    "warning",
    "warning-muted",
    "chart-nominal",
    "chart-after-tax",
    "chart-inflation",
    "chart-expenses",
    "chart-muted",
    "chart-grid",
    "chart-bar-primary-start",
    "chart-bar-primary-end",
    "chart-bar-muted-start",
    "chart-bar-muted-end",
    "chart-gauge-start",
    "chart-gauge-end",
  ];

  const collectTokenNames = () => {
    const names = new Set();
    try {
      const sheets = Array.from(document.styleSheets || []);
      sheets.forEach((sheet) => {
        try {
          const rules = Array.from(sheet.cssRules || []);
          rules.forEach((rule) => {
            if (rule.selectorText === ":root" && rule.style) {
              for (let i = 0; i < rule.style.length; i += 1) {
                const prop = rule.style[i];
                if (prop && prop.startsWith("--token-")) {
                  names.add(prop.slice(8));
                }
              }
            }
          });
        } catch (_err) {
          // ignore cross-origin or file:// stylesheet access errors
        }
      });
    } catch (_err) {
      // fallback below handles file:// restrictions
    }
    return names.size > 0 ? Array.from(names) : FALLBACK_TOKEN_NAMES;
  };

  const colorMappings = collectTokenNames()
    .map((name) => `      --color-${name}: var(--token-${name});`)
    .join("\n");

  const styleEl = document.createElement("style");
  styleEl.setAttribute("type", "text/tailwindcss");
  styleEl.textContent = `
    @theme inline {
${colorMappings}
      --font-sans: "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
    }

    html {
      color-scheme: dark;
      scrollbar-color: var(--token-scrollbar-thumb) transparent;
      --control: 36px;
      --compact: 32px;
      --field-height: max(40px, var(--control));
      --field-surface: color-mix(in srgb, var(--token-secondary) 55%, var(--token-popover));
      --gutter: 16px;
      scroll-padding-block: 16px calc(110px + env(safe-area-inset-bottom));
      background: var(--token-background) radial-gradient(ellipse 80% 340px at 35% -60px,
        var(--token-glow-mid), var(--token-glow-outer) 54%, var(--token-background));
      color: var(--token-foreground);
      font-family: "Inter", ui-sans-serif, system-ui, sans-serif;
      font-variant-numeric: tabular-nums;
      -webkit-font-smoothing: antialiased;
      -webkit-text-size-adjust: 100%;
    }

    p, label { text-wrap: pretty; }
    h1, h2, h3, header p, #sheet-subtitle { text-wrap: balance; }
    h1 { font-size: 24px; line-height: 1.25; font-weight: 600; letter-spacing: -.04em; }
    h2 { font-size: 19px; line-height: 1.3; font-weight: 600; letter-spacing: -.03em; }
    .figure, input[type=number] {
      font-family: "Space Grotesk", "Inter", ui-sans-serif, system-ui, sans-serif;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -.015em;
    }
    .balance, .total { letter-spacing: -.035em; }
    .total {
      font-size: clamp(32px, 10.2vw, 52px);
      line-height: 1.1;
    }
    .summary {
      margin-inline: calc(-1 * var(--gutter));
      padding-inline: var(--gutter);
    }
    @media (width < 640px) {
      .forecast {
        --plot-bleed: var(--gutter);
        margin-inline: calc(-1 * var(--plot-bleed));
        padding-inline: var(--plot-bleed);
      }
    }
    .plot {
      --point-inset: 10px;
      height: clamp(224px, 40cqi, 340px);
    }
    .plot-art {
      height: 100%;
      margin-inline: calc(-1 * var(--plot-bleed, 0px));
      padding-inline: calc(var(--plot-bleed, 0px) + var(--point-inset));
      overflow: hidden;
    }
    [data-cursor], [data-dates] {
      inset-inline: var(--point-inset);
    }
    .plot[data-at-scale="true"] .plot-tick {
      margin-inline: calc(2 * var(--point-inset) + 4px);
    }
    .plot input::-webkit-slider-thumb {
      appearance: none;
      width: calc(2 * var(--point-inset));
      height: 100%;
    }
    .plot input::-moz-range-thumb {
      width: calc(2 * var(--point-inset));
      border: 0;
    }
    .plot:has(:focus-visible) {
      outline: 2px solid var(--token-ring);
      outline-offset: -2px;
    }
    .plot-marker {
      position: absolute;
      left: var(--x);
      top: var(--y);
      width: 12px;
      height: 12px;
      translate: -50% -50%;
      background: currentColor;
      border: 2px solid var(--token-hero-mid);
      border-radius: 50%;
      box-shadow: 0 0 0 4px var(--token-hero-border);
    }
    .plot-bubble {
      position: absolute;
      left: var(--x);
      bottom: 82%;
      translate: calc(-1 * var(--x)) 0;
      box-shadow: 0 4px 14px rgb(22 8 1 / 28%);
    }
    [data-cursor]::before {
      content: "";
      position: absolute;
      top: 18%;
      bottom: 16%;
      left: var(--x);
      width: 1px;
      background: linear-gradient(var(--token-foreground-secondary), transparent);
    }
    .dock {
      outline: 1px solid var(--token-border-subtle);
      backdrop-filter: blur(18px);
    }
    main:has(.summary) { isolation: isolate; }
    .summary {
      --token-muted-foreground: var(--token-foreground-secondary);
      position: relative;
      padding-bottom: 12px;
    }
    .allocation-summary { --summary-tint: color-mix(in srgb, var(--token-glow-core) 88%, transparent); }
    .maturity-summary { --summary-tint: color-mix(in srgb, var(--risk-tint) 20%, transparent); }
    .summary::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: -20px 0;
      pointer-events: none;
      background: radial-gradient(ellipse 78% 50% at 22% 50%, var(--summary-tint), transparent);
    }
    @media (min-width: 640px) {
      html { --gutter: 28px; }
    }
    @media (min-width: 1024px) {
      html { --gutter: 32px; }
      .total { font-size: clamp(32px, 3.25vw, 52px); }
      .forecast > svg, .plot-area {
        mask-image: linear-gradient(to right, transparent, black 12% 88%, transparent);
      }
      .plot-area { mask-origin: view-box; }
      .plot-art {
        mask-image:
          linear-gradient(to top, black 15%, transparent 18%),
          linear-gradient(to right, transparent, rgb(0 0 0 / 60%) 12px, black 36px calc(100% - 36px), rgb(0 0 0 / 60%) calc(100% - 12px), transparent);
      }
      .summary::before {
        inset-block: -64px;
        mask-image: radial-gradient(ellipse closest-side at 40% 50%, black 30%, transparent 96%);
      }
    }
    @media (min-width: 1280px) {
      html { --gutter: 40px; }
    }
    :is(button, input, select, textarea) { font-variant-numeric: tabular-nums; }
    a, button, select {
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background-color 140ms, border-color 140ms, color 140ms, transform 140ms;
    }
    @media (max-width: 1023px), (any-pointer: coarse) {
      html { --control: 44px; --compact: 44px; }
    }
    @layer base { button, a { min-height: var(--compact); } }
    button:disabled { cursor: not-allowed; }
    :is(a,button):active:not(:disabled) { transform: scale(.975); }
    :is(a,button,input,textarea,select,[tabindex]):focus-visible {
      outline: 2px solid var(--token-ring);
      outline-offset: 2px;
    }
    ::selection { color: var(--token-primary-foreground); background: var(--token-primary); }
    label, .field-label {
      display: block;
      font-size: 13px;
      line-height: 18px;
      font-weight: 500;
      color: var(--token-foreground-secondary);
    }
    .field-label { margin-bottom: 6px; }
    :where(input:not([type=range]), select, textarea, .field-control, .field-segments) {
      min-height: var(--field-height);
      min-width: 0;
      max-width: 100%;
      border: 1px solid var(--token-input);
      border-radius: 12px;
      background-color: var(--field-surface);
    }
    :where(input:not([type=range]), select, textarea) {
      width: 100%;
      caret-color: var(--token-primary);
      color: var(--token-foreground);
      font-size: 16px;
      font-weight: 500;
    }
    @layer base {
      input:not([type=range]), select, textarea { padding-inline: 12px; }
    }
    select { appearance: none; padding-right: 36px; text-overflow: ellipsis; }
    input::placeholder { color: var(--token-subtle-foreground); }
    .field-segments {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
    }
    .field-segments > button {
      min-height: var(--field-height);
      margin-block: -1px;
      border: 4px solid transparent;
      border-radius: 12px;
      background-clip: padding-box;
      padding: 2px;
      font-size: 12px;
      line-height: 1.25;
      font-weight: 600;
    }
    .field-segments > button:focus-visible { outline-offset: -3px; }
    @media (hover: hover) {
      :where(input:not([type=range]), select, textarea, .field-control:enabled, .field-segments):hover {
        border-color: var(--token-subtle-foreground);
      }
    }
    :where(input:not([type=range]), select, textarea):focus,
    .field-control:is(:focus-visible, [aria-expanded=true], [aria-pressed=true]),
    .field-control:has(+ select:focus-visible),
    .field-segments:focus-within { border-color: var(--token-ring); }
    .field-control[aria-pressed=true] { background-color: var(--token-hero-action); }
    :is(input, select, textarea, .field-control)[aria-invalid=true] {
      border-color: var(--token-negative);
      outline-color: var(--token-negative);
    }
    html:has(dialog[open]) { overflow: hidden; }
    #app:has(dialog[open]) { padding-right: var(--scrollbar-width); }
    dialog::backdrop { background: rgb(0 0 0 / 75%); }
    @media (min-width: 768px) {
      dialog.date-picker::backdrop { background: transparent; }
    }
    dialog { --token-surface-inset: var(--field-surface); }
    dialog [data-sheet-actions] button { min-height: var(--field-height); }
    dialog h2 { font-size: 21px; line-height: 1.25; }
    dialog [data-sheet-body] { scroll-padding-block: 16px; }
    @media (min-width: 1024px) {
      input:not([type=range]), select, textarea { font-size: 14px; }
      html { overflow-y: scroll; scroll-padding-bottom: 72px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        transition: none !important;
        animation: none !important;
        scroll-behavior: auto !important;
      }
      :is(a,button):active:not(:disabled) { transform: none; }
    }
  `;
  document.head.appendChild(styleEl);
})();
