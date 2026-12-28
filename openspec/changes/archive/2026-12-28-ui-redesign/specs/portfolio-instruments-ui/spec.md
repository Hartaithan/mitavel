# Spec Delta

## ADDED Requirements

### Requirement: Active Capital Allocation by Currency

Portfolio SHALL expose the share of each positive active currency balance as a percentage of total active capital using the same opening balances and manual FX snapshot as the summary. Exclude planned balances, matured instruments and idle capital. Provide a readable currency, native active balance and percentage for every segment without requiring interaction with a graphic.

#### Scenario: Mixed holdings and changing rates

- **WHEN** active balances are 90,000 RUB and 1,000 USD at 90 RUB per USD with additional planned and idle funds
- **THEN** RUB and USD each account for 50.0% regardless of the display currency, search text or instrument filter
- **AND** changing only the quote to 60 RUB per USD updates the shares to 60.0% and 40.0% respectively with the refreshed summary while the labeled balances remain 90,000 RUB and 1,000 USD

#### Scenario: No active capital

- **WHEN** the portfolio is empty, entirely planned or matured, or all active balances are zero
- **THEN** the summary retains the actual counts and monetary values and omits the allocation graphic and percentages without suggesting that capital is deployed

#### Scenario: Single positive currency

- **WHEN** only one currency holds positive active capital
- **THEN** that currency accounts for 100.0% and no residual share is attributed to another currency

### Requirement: Portfolio Data Availability

Portfolio SHALL distinguish initial loading, a confirmed empty portfolio, no matching results and unavailable data. During a refresh the last successful values for the same query SHALL remain readable when available, with each amount labeled in the currency of its own snapshot.

#### Scenario: Loading or refreshing the summary

- **WHEN** a populated portfolio is loading for the first time or recalculating after an edit or FX change
- **THEN** each pending region indicates loading only while it has no usable data and never substitutes empty holdings or an assumed exchange rate

#### Scenario: Read failure

- **WHEN** a portfolio read fails without usable results
- **THEN** the affected region or screen displays localized error feedback instead of a zero balance or no-matches prompt, preserves draft data and resumes normal presentation on successful recovery

### Requirement: Ledger Interaction Continuity

Portfolio SHALL preserve its search and selected filter across editor sessions, reapply them to refreshed data and keep the full summary and rule set independent of the filtered instrument list.

#### Scenario: Identifying lifecycle status in filtered results

- **WHEN** search or filtering leaves instruments across one or more lifecycle states
- **THEN** the flat ledger keeps Active, Planned and Matured order with status badges on Planned and Matured rows and retains the established instrument ordering and action eligibility

#### Scenario: A matching instrument changes

- **WHEN** a user edits the last matching instrument so it no longer meets the active filter or search
- **THEN** the criteria remain in place, the no-matches action clears both criteria, and the portfolio summary still includes all eligible instruments

#### Scenario: Canceling reconciliation

- **WHEN** a user cancels an override on an eligible filtered row and confirms discard if required
- **THEN** the same filtered results and original balance remain available with no draft mutation or success message
