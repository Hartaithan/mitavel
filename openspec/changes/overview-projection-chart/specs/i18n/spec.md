# Spec Delta

## MODIFIED Requirements

### Requirement: Locale-Aware Currency, Number, and Percentage Formatting

The formatting module SHALL provide `Intl.NumberFormat`-backed formatters for currencies, structured currency parts, numbers, and decimal-ratio percentages respecting the active locale's separators and currency symbols, supporting optional standard or compact notation (`notation: "standard" | "compact"`), normalizing `-0` (including values rounding to zero) to unsigned `0`, and returning structured integer, decimal, compact, sign, and currency parts for styled KPI rendering.

#### Scenario: Formatting currencies in English and Russian locales

- **WHEN** formatting `1000000` in `RUB` and `5000` in `USD` under `en` and `ru`
- **THEN** `en` uses comma thousand separators and dot decimal separators, `ru` uses non-breaking space grouping, comma decimal separators, and currency symbols (`₽` / `$`), and signed formatting includes explicit `+` or `-` signs for non-zero values

#### Scenario: Normalizing negative zero in formatted outputs

- **WHEN** formatting `-0` or `-0.001` with 2 decimal fraction digits
- **THEN** the formatted output renders as unsigned zero without a leading minus sign

#### Scenario: Extracting structured currency parts for Hero KPI rendering

- **WHEN** requesting structured currency parts for a monetary amount
- **THEN** the result exposes separate `integerPart`, `decimalPart`, `compactPart`, `currencyPart`, `signPart`, and raw `Intl.NumberFormatPart` entries without requiring regex parsing by UI components

#### Scenario: Formatting compact numbers and currencies in English and Russian

- **WHEN** formatting `4500000` with `notation: "compact"` via `formatNumber`, `formatCurrency`, or `formatCurrencyParts` under `en` and `ru`
- **THEN** compact suffixes (`M` / `K` in `en`, localized compact suffixes in `ru`) are preserved in both formatted strings and `formatCurrencyParts.compactPart`, default `minimumFractionDigits` is `0` when omitted in compact currency formatting, and `-0` still normalizes to unsigned `0`

#### Scenario: Formatting decimal-ratio percentages

- **WHEN** formatting `0.125` as a percentage in `en` and `ru`
- **THEN** `en` renders `12.5%` and `ru` renders `12,5` followed by `%` with locale-appropriate spacing
