export type CalendarDate = `${number}-${number}-${number}`;

export interface CalendarDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface ValidatedDayParts {
  readonly date: CalendarDate;
  readonly dayOfMonth: number;
  readonly monthDays: number;
  readonly isFirstDay: boolean;
  readonly isLastDay: boolean;
}
