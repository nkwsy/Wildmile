"use client";
import { useRef, useState } from "react";
import dayjs from "dayjs";
import { ActionIcon, CheckIcon } from "@mantine/core";
import { useDidUpdate, useDisclosure } from "@mantine/hooks";
import {
  DateInput as MantineDateInput,
  DatePicker as MantineDatePicker,
  DatePickerInput as MantineDatePickerInput,
  DateTimePicker as MantineDateTimePicker,
  PickerInputBase,
  TimeInput,
} from "@mantine/dates";
import { dateWithTime, parseTypedDate, pickerDate } from "lib/pickerDate";

// Mantine 8 date pickers give strings. Forms, filters, URLs and saved records in this
// app use Date objects, so import the pickers from here instead of @mantine/dates.
// They give a Date, or null when cleared, exactly as Mantine 7 did. They handle single
// dates only. TimeInput still gives an event and can come straight from @mantine/dates.

// A picked day keeps the time of the date it replaces. A typed one doesn't.
export function DateInput({ value, onChange, minDate, ...props }) {
  // Without a value, open on this month, or on the month of a later minDate. Mantine 8
  // does the opposite: it opens on the month of a minDate in the past.
  const [shownDate, setShownDate] = useState(null);
  const now = new Date();
  const firstShown = minDate && minDate > now ? minDate : now;

  return (
    <MantineDateInput
      dateParser={parseTypedDate}
      {...props}
      minDate={minDate}
      date={shownDate || firstShown}
      onDateChange={setShownDate}
      value={value}
      onChange={(next) => onChange?.(pickerDate(next, value))}
    />
  );
}

const formatTime = (date) => (date ? dayjs(date).format("HH:mm") : "");

// Mantine 7's DateTimePicker, which has the browser's own time field. Mantine 8 replaced
// that with a field that reads some typing differently: 1430 became 00:30.
// A picked day keeps the time of the date it replaces. A typed time has no seconds.
export function DateTimePicker({ value, onChange, ...props }) {
  const [opened, dropdown] = useDisclosure(false);
  const [level, setLevel] = useState("month");
  // Can be empty while the time is incomplete, and value then keeps its last time
  const [time, setTime] = useState(formatTime(value));
  const timeRef = useRef(null);

  useDidUpdate(() => {
    if (!opened) setTime(formatTime(value));
  }, [value, opened]);

  useDidUpdate(() => {
    if (opened) setLevel("month");
  }, [opened]);

  return (
    <PickerInputBase
      __staticSelector="DateTimePicker"
      {...props}
      type="default"
      value={value}
      formattedValue={value ? dayjs(value).format("DD/MM/YYYY HH:mm") : ""}
      dropdownOpened={opened}
      dropdownHandlers={dropdown}
    >
      <MantineDatePicker
        value={value}
        defaultDate={value}
        onLevelChange={setLevel}
        onChange={(day) => {
          onChange?.(pickerDate(day, value));
          timeRef.current?.focus();
        }}
      />
      {level === "month" && (
        <div className={MantineDateTimePicker.classes.timeWrapper}>
          <TimeInput
            ref={timeRef}
            className={MantineDateTimePicker.classes.timeInput}
            value={time}
            onChange={(event) => {
              const next = event.currentTarget.value;
              setTime(next);
              if (next) onChange?.(dateWithTime(value, next));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                dropdown.close();
              }
            }}
          />
          <ActionIcon variant="default" size="input-sm" onClick={dropdown.close}>
            <CheckIcon size="30%" />
          </ActionIcon>
        </div>
      )}
    </PickerInputBase>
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
