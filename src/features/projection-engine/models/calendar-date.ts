export type CalendarDate = `${number}-${number}-${number}`;

export interface CalendarDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}
