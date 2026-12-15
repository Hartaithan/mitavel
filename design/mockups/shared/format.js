(() => {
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

  const formatUsd = (value, opts) => {
    const options = opts || {};
    const decimals = options.decimals === undefined ? 2 : options.decimals;
    const sign = options.signed && value > 0 ? "+" : value < 0 ? "-" : "";
    const abs = Math.abs(value);
    const formatted = abs.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${sign}$${formatted}`;
  };

  const formatSignedPct = (value, decimals = 2) => {
    const sign = value > 0 ? "+" : value < 0 ? "-" : "";
    return `${sign}${Math.abs(value).toFixed(decimals)}%`;
  };

  const computeEffectiveYield = (params) => {
    const p = params || {};
    const nominalAnnualRate = p.nominalAnnualRate || 0;
    const taxDragRatio = p.taxDragRatio || 0;
    const afterTaxAnnualRate = p.afterTaxEnabled
      ? nominalAnnualRate * (1 - taxDragRatio)
      : nominalAnnualRate;
    const basis = p.inflationBasis || "off";
    let activeInflationRate = 0;
    if (basis === "official") {
      activeInflationRate = p.officialInflationRate || 0;
    } else if (basis === "personal") {
      activeInflationRate = p.personalInflationRate || 0;
    }
    const realAnnualRate =
      (1 + afterTaxAnnualRate) / (1 + activeInflationRate) - 1;
    return {
      nominalAnnualRate,
      afterTaxAnnualRate,
      realAnnualRate,
      activeInflationRate,
    };
  };

  window.MitavelKit = Object.assign(window.MitavelKit || {}, {
    formatRubParts,
    formatRub,
    formatCompactRub,
    formatUsd,
    formatSignedPct,
    computeEffectiveYield,
  });
})();
