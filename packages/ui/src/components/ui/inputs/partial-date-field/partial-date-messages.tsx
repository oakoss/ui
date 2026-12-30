export type PartialDateFieldMessages = typeof defaultMessages;

export const defaultMessages = {
  calendarLabel: (date?: string) =>
    date === undefined ? 'Choose a date' : `Choose a date, ${date}`,
  changeLabel: 'Change',
  choiceLabel: 'Which date?',
  choiceMessage: 'Choose which date you mean.',
  clearLabel: 'Clear',
  exampleLabel: (whole: string, part?: string) =>
    part === undefined
      ? `For example, ${whole}`
      : `For example, ${whole}, or just ${part}`,
  maxMessage: (date: string) => `Enter a date no later than ${date}.`,
  minMessage: (date: string) => `Enter a date no earlier than ${date}.`,
  noSuchDayMessage: 'That month doesn’t have that day. Check the day.',
  onlyLabel: (date: string) => `Only ${date}`,
  precisionMessage: (precision: 'day' | 'month' | 'year') =>
    ({
      day: 'Enter the day, month and year.',
      month: 'Enter at least a month and a year.',
      year: 'Enter at least a year.',
    })[precision],
  unreadLabel: 'Kept as written',
  unreadMessage: (example: string) =>
    `We can’t read this as a date. Try one like ${example}.`,
  weekdayLabel: 'That date is another weekday. Use it anyway?',
  weekdayMessage: 'Check the weekday and the date.',
};

declare global {
  interface OakossUiStrings {
    partialDateField: typeof defaultMessages;
  }
}
