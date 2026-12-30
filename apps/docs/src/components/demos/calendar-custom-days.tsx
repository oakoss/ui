import { Calendar } from '@oakoss/ui/components/ui/inputs/calendar';
import { type DateValue, useLocale } from 'react-aria-components';

const lowest = 89;

export function CalendarCustomDays() {
  const { locale } = useLocale();
  const price = new Intl.NumberFormat(locale, {
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
    style: 'currency',
  });
  return (
    <div className="not-prose">
      <Calendar
        aria-label="Departure date"
        cellDetail={({ date, isUnavailable }) => {
          if (isUnavailable) return 'Sold out';
          const fare = fareOn(date);
          return fare === lowest
            ? `${price.format(fare)}, lowest fare`
            : price.format(fare);
        }}
        isDateUnavailable={isSoldOut}
        renderCell={({ date, formattedDate, isToday, isUnavailable }) => (
          <span
            className={`flex flex-col items-center leading-none ${isToday ? 'font-bold' : ''}`}
          >
            {formattedDate}
            {isUnavailable ? null : (
              <span
                className={`text-[0.625rem] ${fareOn(date) === lowest ? 'font-bold' : 'opacity-70'}`}
              >
                {price.format(fareOn(date))}
              </span>
            )}
          </span>
        )}
      />
    </div>
  );
}

function fareOn({ day }: DateValue) {
  return [129, 99, 149, lowest, 119][day % 5] ?? lowest;
}

function isSoldOut({ day }: DateValue) {
  return day % 9 === 0;
}
