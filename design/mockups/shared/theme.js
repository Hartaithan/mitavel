(() => {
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
      scrollbar-gutter: stable;
    }

    html,
    body {
      background-color: var(--token-background);
      color: var(--token-foreground);
      font-family: "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .tabular-nums {
      font-variant-numeric: tabular-nums;
      font-feature-settings: "tnum" 1;
    }

    .hero-card {
      position: relative;
      overflow: hidden;
      background-color: var(--token-hero-start);
      border: 1px solid var(--token-hero-border);
    }

    .hero-action-btn {
      background: var(--token-hero-action);
      border: 1px solid var(--token-hero-action-border);
      transition: background-color 150ms ease, transform 150ms ease;
    }

    .hero-action-btn:hover {
      background: rgba(255, 255, 255, 0.18);
    }

    button:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--token-ring);
      outline-offset: 2px;
    }

    button:active:not(:disabled) {
      transform: scale(0.985);
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
      }
      button:active:not(:disabled) {
        transform: none;
      }
    }

    .card-surface {
      background: var(--token-card);
      border: 1px solid var(--token-border-subtle);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }

    .inset-well {
      background: var(--token-surface-inset);
      border: 1px solid var(--token-border-subtle);
    }

    .glass-surface {
      background: var(--token-glass-surface);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--token-glass-border);
      box-shadow: 0 16px 36px rgba(0, 0, 0, 0.45);
    }

    .glass-control {
      background: var(--token-glass-control);
      border: 1px solid var(--token-glass-border);
      transition: background-color 150ms ease;
    }

    .glass-control:hover {
      background: rgba(255, 255, 255, 0.14);
    }

    .glass-tooltip {
      background: var(--token-glass-tooltip);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid var(--token-glass-border);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.48);
    }

    .chip-active {
      background: var(--token-chip-active);
      color: var(--token-chip-active-foreground);
    }

    .chip-inactive {
      background: var(--token-secondary);
      color: var(--token-muted-foreground);
      border: 1px solid transparent;
    }

    .chip-inactive:hover {
      color: var(--token-foreground);
      border-color: var(--token-border);
    }

    .mockup-scroll::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    .mockup-scroll::-webkit-scrollbar-track {
      background: transparent;
    }

    .mockup-scroll::-webkit-scrollbar-thumb {
      background: rgba(141, 152, 178, 0.24);
      border-radius: 9999px;
    }
  `;
  document.head.appendChild(styleEl);
})();
