"use client";
import { useRef } from "react";
import dayjs from "dayjs";
import {
  DateInput as MantineDateInput,
  DatePicker as MantineDatePicker,
  DatePickerInput as MantineDatePickerInput,
  DateTimePicker as MantineDateTimePicker,
} from "@mantine/dates";
import { parseTypedDate, pickerDate } from "lib/pickerDate";

// Mantine 8 date pickers give strings. Forms, filters, URLs and saved records in this
// app use Date objects, so import the pickers from here instead of @mantine/dates.
// They give a Date, or null when cleared, exactly as Mantine 7 did. They handle single
// dates only. TimeInput still gives an event and can come straight from @mantine/dates.

// A picked day keeps the time of the date it replaces. A typed one doesn't.
export function DateInput({ value, onChange, ...props }) {
  return (
    <MantineDateInput
      dateParser={parseTypedDate}
      {...props}
      value={value}
      onChange={(next) => onChange?.(pickerDate(next, value))}
    />
  );
}

// Typing the hour moves on to the minutes by itself. Clicking the minutes after that
// would drop their selection, and "07" typed into "34" becomes 59. So a press on the
// time field that is already active leaves its selection alone.
const timeFieldProps = {
  onMouseDown: (event) => {
    event.stopPropagation(); // as Mantine's own handler, which this replaces
    if (event.currentTarget === document.activeElement) event.preventDefault();
  },
};

// A picked day keeps the time of the date it replaces, with its seconds, which
// Mantine 8 drops. A typed time replaces it, and has no seconds.
export function DateTimePicker({ value, onChange, timePickerProps, ...props }) {
  const timeTyped = useRef(false);

  return (
    <MantineDateTimePicker
      {...props}
      value={value}
      timePickerProps={{
        // AM and PM, like the browser's own time field that Mantine 7 used
        format: "12h",
        // Without this, clearing only the minutes would clear the hour too
        value: value ? dayjs(value).format("HH:mm:ss") : "",
        hoursInputProps: timeFieldProps,
        minutesInputProps: timeFieldProps,
        ...timePickerProps,
        // Called just before the picker's own onChange, or alone with "" while the
        // time is incomplete
        onChange: (time) => {
          timeTyped.current = time !== "";
          timePickerProps?.onChange?.(time);
        },
      }}
      onChange={(next) => {
        const keepTime = !timeTyped.current;
        timeTyped.current = false;
        onChange?.(pickerDate(next, keepTime ? value : null));
      }}
    />
  );
}

// These two give midnight, whatever they replace.
export function DatePickerInput({ onChange, ...props }) {
  return (
    <MantineDatePickerInput
      {...props}
      onChange={(next) => onChange?.(pickerDate(next))}
    />
  );
}

export function DatePicker({ onChange, ...props }) {
  return (
    <MantineDatePicker
      {...props}
      onChange={(next) => onChange?.(pickerDate(next))}
    />
  );
}
