import { MouseEvent as ReactMouseEvent, ReactElement, useEffect, useRef, useState } from "react";
import { ActionValue, DynamicValue, EditableValue } from "mendix";
import { CustomizedDateRangePickerContainerProps } from "../typings/CustomizedDateRangePickerProps";
import "./ui/CustomizedDateRangePicker.css";

type PickerType = "Date" | "Time" | "DateTime" | "Year";
type TimeFormat = "hour12" | "hour24";

type PickerProps = CustomizedDateRangePickerContainerProps & {
    startDate: EditableValue<Date>;
    endDate?: EditableValue<Date>;
    minDate?: DynamicValue<Date>;
    maxDate?: DynamicValue<Date>;
    minTime?: DynamicValue<Date>;
    maxTime?: DynamicValue<Date>;
    pickerType: PickerType;
    timeFormat: TimeFormat;
    onEnter?: ActionValue;
    onLeave?: ActionValue;
    onChange?: ActionValue;
};

const pad = (value: number): string => String(value).padStart(2, "0");

const sameDay = (a: Date, b: Date): boolean =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const dateKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const dayKeyCompare = (a: Date, b: Date): number => {
    const aTime = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
    const bTime = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
    return aTime - bTime;
};

const formatDate = (date: Date, type: PickerType, format: TimeFormat): string => {
    const dateText = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;

    if (type === "Date") {
        return dateText;
    }

    if (type === "Year") {
        return String(date.getFullYear());
    }

    const hours = format === "hour12" ? date.getHours() % 12 || 12 : date.getHours();

    const timeText =
        `${pad(hours)}:${pad(date.getMinutes())}` +
        (format === "hour12" ? (date.getHours() >= 12 ? " PM" : " AM") : "");

    return type === "Time" ? timeText : `${dateText} ${timeText}`;
};

const withDate = (original: Date | undefined, selected: Date): Date => {
    const result = original ? new Date(original) : new Date();

    result.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());

    return result;
};

const withTime = (original: Date | undefined, hours: number, minutes: number): Date => {
    const result = original ? new Date(original) : new Date();
    result.setHours(hours, minutes, 0, 0);
    return result;
};

const getTimeMinutes = (date: Date | undefined): number | undefined =>
    date ? date.getHours() * 60 + date.getMinutes() : undefined;

const isToday = (date: Date | undefined): boolean => {
    if (!date) {
        return false;
    }

    const today = new Date();

    return (
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate()
    );
};

export function CustomizedDateRangePicker(props: PickerProps): ReactElement {
    const {
        startDate,
        endDate,
        minDate,
        maxDate,
        minTime,
        maxTime,
        dateRange,
        pickerType,
        placeholder,
        labelCaption,
        showLabel,
        clearable,
        inline,
        editable,
        showAsterisk,
        timeInterval,
        timeFormat,
        showWeekNumbers,
        onEnter,
        onLeave,
        onChange
    } = props;

    const [open, setOpen] = useState(false);
    const [hoveredDay, setHoveredDay] = useState<Date | undefined>(undefined);

    /*
     * Range selection state.
     * `anchor` is the first day of a range that is still being selected
     * (after the first click, or while dragging). It is cleared once the
     * range is complete.
     */
    const [anchor, setAnchorState] = useState<Date | undefined>(undefined);
    const anchorRef = useRef<Date | undefined>(undefined);
    const anchorStartValueRef = useRef<Date | undefined>(undefined);
    const draggingRef = useRef(false);
    const pressCreatedAnchorRef = useRef(false);

    const setAnchor = (day: Date | undefined): void => {
        anchorRef.current = day;
        setAnchorState(day);
    };

    const rootRef = useRef<HTMLDivElement>(null);

    const start = startDate.value ?? undefined;
    const end = dateRange ? endDate?.value ?? undefined : undefined;

    const min = minDate?.value ?? undefined;
    const max = maxDate?.value ?? undefined;

    const minTimeMinutes = getTimeMinutes(minTime?.value ?? undefined);
    const maxTimeMinutes = getTimeMinutes(maxTime?.value ?? undefined);

    const rangeMode = Boolean(dateRange);

    /*
     * Validation feedback set in a microflow/nanoflow ("Validation feedback"
     * activity) arrives through each attribute's `validation`.
     * - Date range off: feedback on the Start date attribute is shown.
     * - Date range on: feedback on either the Start or End date attribute is shown.
     * Mendix clears the feedback automatically when the attribute value changes.
     */
    const startValidation = startDate.validation;
    const endValidation = rangeMode ? endDate?.validation : undefined;

    const hasValidationError = Boolean(startValidation || endValidation);
    const rangeConfigurationError = rangeMode && !endDate;

    const disabled = !editable || startDate.readOnly || rangeConfigurationError;

    const interval = Math.max(1, Math.min(60, timeInterval || 15));

    const initialDate = start ?? new Date();

    const [visibleMonth, setVisibleMonth] = useState(
        () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
    );

    /*
     * Calendar view: "days" (normal month grid), "months" (12 months of a
     * year) or "years" (a block of 12 years). Clicking the header title
     * moves up a level, so jumping several years back takes a few clicks
     * instead of clicking the previous-month arrow many times.
     */
    const [calendarView, setCalendarView] = useState<"days" | "months" | "years">("days");

    const resetSelectionState = (): void => {
        setAnchor(undefined);
        anchorStartValueRef.current = undefined;
        draggingRef.current = false;
        pressCreatedAnchorRef.current = false;
        setHoveredDay(undefined);
    };

    useEffect(() => {
        if (!open || inline) {
            return;
        }

        const handleOutsideClick = (event: MouseEvent): void => {
            if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
                setOpen(false);
                resetSelectionState();
                onLeave?.execute();
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, inline, onLeave]);

    // A drag released outside the day buttons ends the drag; the first day
    // stays selected so the user can still click the last day.
    useEffect(() => {
        const handleMouseUp = (): void => {
            draggingRef.current = false;
        };

        document.addEventListener("mouseup", handleMouseUp);

        return () => {
            document.removeEventListener("mouseup", handleMouseUp);
        };
    }, []);

    const commitChange = (): void => {
        onChange?.execute();
    };

    const showPicker = (): void => {
        if (disabled || open) {
            return;
        }

        const current = start ?? new Date();

        setVisibleMonth(new Date(current.getFullYear(), current.getMonth(), 1));

        resetSelectionState();
        setCalendarView("days");
        setOpen(true);

        onEnter?.execute();
    };

    const closePicker = (): void => {
        setOpen(false);
        resetSelectionState();
        onLeave?.execute();
    };

    const isOutOfBounds = (day: Date): boolean =>
        Boolean(min && dayKeyCompare(day, min) < 0) || Boolean(max && dayKeyCompare(day, max) > 0);

    // Year mode keeps the month/day of the current start value.
    const toSelectable = (day: Date, base: Date | undefined): Date =>
        pickerType === "Year" ? new Date(day.getFullYear(), base?.getMonth() ?? 0, base?.getDate() ?? 1) : day;

    const applyDate = (base: Date | undefined, day: Date): Date => {
        const next = withDate(base, toSelectable(day, base));

        if (pickerType === "Date") {
            next.setHours(0, 0, 0, 0);
        }

        return next;
    };

    /* ---------- Single date selection ---------- */

    const selectSingle = (day: Date): void => {
        if (isOutOfBounds(day)) {
            return;
        }

        startDate.setValue(applyDate(start, day));
        commitChange();
        closePicker();
    };

    /* ---------- Range selection (drag or two clicks) ---------- */

    const beginRange = (day: Date): void => {
        const nextStart = applyDate(start, day);

        startDate.setValue(nextStart);

        if (endDate && !endDate.readOnly && end) {
            endDate.setValue(undefined);
        }

        anchorStartValueRef.current = nextStart;
        setAnchor(day);
        setHoveredDay(day);

        commitChange();
    };

    const completeRange = (first: Date, last: Date): void => {
        const [from, to] = dayKeyCompare(first, last) <= 0 ? [first, last] : [last, first];

        const base = anchorStartValueRef.current ?? start;

        const nextStart = applyDate(base, from);
        const nextEnd = applyDate(base, to);

        startDate.setValue(nextStart);

        if (endDate && !endDate.readOnly) {
            endDate.setValue(nextEnd);
        }

        resetSelectionState();
        commitChange();

        if (pickerType === "Date" || pickerType === "Year") {
            closePicker();
        }
    };

    const handleDayMouseDown = (day: Date, event: ReactMouseEvent<HTMLButtonElement>): void => {
        if (!rangeMode || event.button !== 0) {
            return;
        }

        // Prevent text selection while dragging across days.
        event.preventDefault();

        draggingRef.current = true;

        if (anchorRef.current) {
            pressCreatedAnchorRef.current = false;
        } else {
            pressCreatedAnchorRef.current = true;
            beginRange(day);
        }
    };

    const handleDayMouseEnter = (day: Date): void => {
        if (rangeMode && anchorRef.current) {
            setHoveredDay(day);
        }
    };

    const handleDayMouseUp = (day: Date): void => {
        if (!rangeMode || !draggingRef.current) {
            return;
        }

        draggingRef.current = false;

        const first = anchorRef.current;

        if (!first) {
            return;
        }

        // A plain click on the first day: wait for the second click.
        if (pressCreatedAnchorRef.current && sameDay(first, day)) {
            return;
        }

        completeRange(first, day);
    };

    const handleDayClick = (day: Date, event: ReactMouseEvent<HTMLButtonElement>): void => {
        if (!rangeMode) {
            selectSingle(day);
            return;
        }

        // Mouse clicks are handled by mousedown/mouseup.
        // detail === 0 means keyboard activation (Enter / Space).
        if (event.detail !== 0) {
            return;
        }

        if (anchorRef.current) {
            completeRange(anchorRef.current, day);
        } else {
            beginRange(day);
        }
    };

    /* ---------- Time selection ---------- */

    const changeTime = (target: "start" | "end", hours: number, minutes: number): void => {
        const isSelectingEnd = rangeMode && target === "end";

        const current = isSelectingEnd ? end ?? (pickerType === "Time" ? start : undefined) : start;

        const next = withTime(current, hours, minutes);
        const selectedMinutes = hours * 60 + minutes;

        const applyTimeLimits = pickerType === "Time" || isToday(next);

        if (applyTimeLimits && minTimeMinutes !== undefined && selectedMinutes < minTimeMinutes) {
            return;
        }

        if (applyTimeLimits && maxTimeMinutes !== undefined && selectedMinutes > maxTimeMinutes) {
            return;
        }

        if (isSelectingEnd) {
            if (!endDate || endDate.readOnly) {
                return;
            }

            // End time must not be earlier than Start time.
            if (start && next.getTime() < start.getTime()) {
                return;
            }

            endDate.setValue(next);
        } else {
            if (min && next < min) {
                return;
            }

            if (max && next > max) {
                return;
            }

            // Start time must not be later than End time.
            if (rangeMode && end && next.getTime() > end.getTime()) {
                return;
            }

            startDate.setValue(next);

            if (!rangeMode) {
                closePicker();
            }
        }

        commitChange();
    };

    const clearValues = (): void => {
        if (disabled) {
            return;
        }

        startDate.setValue(undefined);

        if (rangeMode && endDate && !endDate.readOnly) {
            endDate.setValue(undefined);
        }

        resetSelectionState();

        commitChange();
    };

    const renderMonthYearView = (): ReactElement => {
        const year = visibleMonth.getFullYear();
        const month = visibleMonth.getMonth();
        const isMonths = calendarView === "months";

        // Years view shows 12 years: the decade plus one year either side.
        const decadeStart = Math.floor(year / 10) * 10;
        const firstYear = decadeStart - 1;

        const minYear = min?.getFullYear();
        const maxYear = max?.getFullYear();

        const isMonthOutOfBounds = (monthIndex: number): boolean => {
            const firstDay = new Date(year, monthIndex, 1);
            const lastDay = new Date(year, monthIndex + 1, 0);

            return Boolean(min && dayKeyCompare(lastDay, min) < 0) || Boolean(max && dayKeyCompare(firstDay, max) > 0);
        };

        const isYearOutOfBounds = (value: number): boolean =>
            (minYear !== undefined && value < minYear) || (maxYear !== undefined && value > maxYear);

        const today = new Date();

        const items = isMonths
            ? Array.from({ length: 12 }, (_, index) => {
                  const isSelected = Boolean(
                      (start && start.getFullYear() === year && start.getMonth() === index) ||
                          (rangeMode && end && end.getFullYear() === year && end.getMonth() === index)
                  );

                  return {
                      key: `m-${index}`,
                      label: new Date(year, index, 1).toLocaleDateString(undefined, { month: "short" }),
                      selected: isSelected,
                      current: today.getFullYear() === year && today.getMonth() === index,
                      muted: false,
                      disabled: isMonthOutOfBounds(index),
                      onSelect: () => {
                          setVisibleMonth(new Date(year, index, 1));
                          setCalendarView("days");
                      }
                  };
              })
            : Array.from({ length: 12 }, (_, index) => {
                  const value = firstYear + index;

                  const isSelected = Boolean(
                      (start && start.getFullYear() === value) || (rangeMode && end && end.getFullYear() === value)
                  );

                  return {
                      key: `y-${value}`,
                      label: String(value),
                      selected: isSelected,
                      current: today.getFullYear() === value,
                      muted: index === 0 || index === 11,
                      disabled: isYearOutOfBounds(value),
                      onSelect: () => {
                          setVisibleMonth(new Date(value, month, 1));
                          setCalendarView("months");
                      }
                  };
              });

        const step = (direction: number): void => {
            setVisibleMonth(new Date(year + direction * (isMonths ? 1 : 10), month, 1));
        };

        return (
            <div className="cdp-calendar">
                <div className="cdp-calendar-header">
                    <button
                        type="button"
                        aria-label={isMonths ? "Previous year" : "Previous years"}
                        onClick={() => step(-1)}
                    >
                        ‹
                    </button>

                    <button
                        type="button"
                        className="cdp-calendar-title"
                        aria-label={isMonths ? "Choose year" : "Choose month and day"}
                        onClick={() => setCalendarView(isMonths ? "years" : "days")}
                    >
                        {isMonths ? year : `${decadeStart} – ${decadeStart + 9}`}
                    </button>

                    <button type="button" aria-label={isMonths ? "Next year" : "Next years"} onClick={() => step(1)}>
                        ›
                    </button>
                </div>

                <div className="cdp-period-grid">
                    {items.map(item => (
                        <button
                            type="button"
                            key={item.key}
                            disabled={item.disabled || disabled}
                            className={[
                                "cdp-period",
                                item.selected ? "cdp-period-selected" : "",
                                item.current ? "cdp-period-current" : "",
                                item.muted ? "cdp-period-muted" : ""
                            ]
                                .filter(Boolean)
                                .join(" ")}
                            aria-pressed={item.selected}
                            onClick={item.onSelect}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </div>
        );
    };

    const renderCalendar = (): ReactElement => {
        if (calendarView !== "days") {
            return renderMonthYearView();
        }

        const year = visibleMonth.getFullYear();
        const month = visibleMonth.getMonth();

        const firstWeekday = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: Date[] = [];

        for (let i = 0; i < firstWeekday; i++) {
            cells.push(new Date(year, month, i - firstWeekday + 1));
        }

        for (let day = 1; day <= daysInMonth; day++) {
            cells.push(new Date(year, month, day));
        }

        while (cells.length % 7 !== 0) {
            const lastDay = cells[cells.length - 1];

            cells.push(new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1));
        }

        const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

        // While a range is being selected, preview from the first day to the
        // hovered day; otherwise show the saved range.
        const selecting = rangeMode && anchor !== undefined;

        const pointA = selecting ? anchor : start;
        const pointB = selecting ? hoveredDay ?? anchor : rangeMode ? end : undefined;

        const [rangeLow, rangeHigh] =
            pointA && pointB && dayKeyCompare(pointB, pointA) < 0 ? [pointB, pointA] : [pointA, pointB];

        return (
            <div
                className={selecting ? "cdp-calendar cdp-selecting" : "cdp-calendar"}
                onMouseLeave={() => {
                    if (!draggingRef.current) {
                        setHoveredDay(undefined);
                    }
                }}
            >
                <div className="cdp-calendar-header">
                    <button
                        type="button"
                        aria-label="Previous month"
                        onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}
                    >
                        ‹
                    </button>

                    <button
                        type="button"
                        className="cdp-calendar-title"
                        aria-label="Choose month and year"
                        onClick={() => setCalendarView("months")}
                    >
                        {visibleMonth.toLocaleDateString(undefined, { month: "long" })} {year}
                    </button>

                    <button
                        type="button"
                        aria-label="Next month"
                        onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}
                    >
                        ›
                    </button>
                </div>

                <div
                    className="cdp-weekdays"
                    style={{
                        gridTemplateColumns: showWeekNumbers ? "28px repeat(7, minmax(30px, 1fr))" : undefined
                    }}
                >
                    {showWeekNumbers && <span className="cdp-week-number">Wk</span>}

                    {weekdays.map(day => (
                        <span key={day}>{day}</span>
                    ))}
                </div>

                {Array.from({ length: cells.length / 7 }, (_, weekIndex) => {
                    const weekCells = cells.slice(weekIndex * 7, weekIndex * 7 + 7);

                    return (
                        <div
                            className="cdp-week"
                            key={`${year}-${month}-${weekIndex}`}
                            style={{
                                gridTemplateColumns: showWeekNumbers ? "28px repeat(7, minmax(30px, 1fr))" : undefined
                            }}
                        >
                            {showWeekNumbers && <span className="cdp-week-number">{getWeekNumber(weekCells[0])}</span>}

                            {weekCells.map(day => {
                                const isCurrentMonth = day.getMonth() === month;

                                const isEndpoint = Boolean(
                                    (rangeLow && sameDay(day, rangeLow)) || (rangeHigh && sameDay(day, rangeHigh))
                                );

                                const isBetween = Boolean(
                                    rangeMode &&
                                        rangeLow &&
                                        rangeHigh &&
                                        dayKeyCompare(day, rangeLow) > 0 &&
                                        dayKeyCompare(day, rangeHigh) < 0
                                );

                                const isPreviewEndpoint = Boolean(selecting && hoveredDay && sameDay(day, hoveredDay));

                                return (
                                    <button
                                        type="button"
                                        key={dateKey(day)}
                                        disabled={!isCurrentMonth || isOutOfBounds(day) || disabled}
                                        className={[
                                            "cdp-day",
                                            isEndpoint ? "cdp-selected" : "",
                                            isBetween ? "cdp-in-range" : "",
                                            isPreviewEndpoint ? "cdp-range-preview-end" : "",
                                            !isCurrentMonth ? "cdp-outside-month" : ""
                                        ]
                                            .filter(Boolean)
                                            .join(" ")}
                                        onMouseDown={event => handleDayMouseDown(day, event)}
                                        onMouseEnter={() => handleDayMouseEnter(day)}
                                        onMouseUp={() => handleDayMouseUp(day)}
                                        onClick={event => handleDayClick(day, event)}
                                    >
                                        {day.getDate()}
                                    </button>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        );
    };

    const renderTimes = (target: "start" | "end"): ReactElement => {
        const isEndTarget = rangeMode && target === "end";

        const current = isEndTarget ? end ?? (pickerType === "Time" ? start : undefined) : start;

        const selectedHours = current?.getHours();
        const selectedMinutes = current?.getMinutes();

        const times: ReactElement[] = [];

        const effectiveDate = current ?? new Date();

        const applyTimeLimits = pickerType === "Time" || isToday(effectiveDate);

        const lowerBound = applyTimeLimits ? minTimeMinutes ?? 0 : 0;

        const upperBound = applyTimeLimits ? maxTimeMinutes ?? 1439 : 1439;

        const endNeedsDate = isEndTarget && pickerType === "DateTime" && !end;

        /*
         * Generate time options from the beginning of every hour.
         *
         * Example: interval = 2
         * 00:00, 00:02, 00:04 ...
         * 01:00, 01:02, 01:04 ...
         *
         * The current minute is never used as the starting point.
         */

        for (let hours = 0; hours < 24; hours++) {
            for (let minutes = 0; minutes < 60; minutes += interval) {
                const totalMinutes = hours * 60 + minutes;

                if (totalMinutes < lowerBound || totalMinutes > upperBound) {
                    continue;
                }

                const candidate = withTime(current, hours, minutes);

                // End time cannot be earlier than Start time.
                if (isEndTarget && start && candidate.getTime() < start.getTime()) {
                    continue;
                }

                // Start time cannot be later than End time.
                if (!isEndTarget && rangeMode && end && candidate.getTime() > end.getTime()) {
                    continue;
                }

                // Apply global date bounds to the Start selection.
                if (!isEndTarget && min && candidate < min) {
                    continue;
                }

                if (!isEndTarget && max && candidate > max) {
                    continue;
                }

                const label =
                    timeFormat === "hour12"
                        ? `${hours % 12 || 12}:${pad(minutes)} ${hours >= 12 ? "PM" : "AM"}`
                        : `${pad(hours)}:${pad(minutes)}`;

                times.push(
                    <button
                        type="button"
                        key={totalMinutes}
                        className={
                            current && selectedHours === hours && selectedMinutes === minutes
                                ? "cdp-time cdp-time-selected"
                                : "cdp-time"
                        }
                        disabled={disabled || (isEndTarget && Boolean(endDate?.readOnly)) || endNeedsDate}
                        onClick={() => changeTime(target, hours, minutes)}
                    >
                        {label}
                    </button>
                );
            }
        }

        return (
            <div className="cdp-time-panel" key={target}>
                <strong>{rangeMode ? (isEndTarget ? "End time" : "Start time") : "Time"}</strong>

                <div className="cdp-time-list">
                    {endNeedsDate ? (
                        <span className="cdp-no-times">Select an end date first.</span>
                    ) : times.length > 0 ? (
                        times
                    ) : (
                        <span className="cdp-no-times">No selectable times in this range.</span>
                    )}
                </div>
            </div>
        );
    };

    const displayValue = rangeMode
        ? `${start ? formatDate(start, pickerType, timeFormat) : ""}${
              end ? ` – ${formatDate(end, pickerType, timeFormat)}` : ""
          }`
        : start
        ? formatDate(start, pickerType, timeFormat)
        : "";

    const shouldShowPicker = inline || open;

    const showTimes = pickerType === "Time" || pickerType === "DateTime";

    return (
        <div
            className={["cdp-root", props.class, hasValidationError ? "has-error" : ""].filter(Boolean).join(" ")}
            style={props.style}
            ref={rootRef}
        >
            {showLabel && (
                <label className="cdp-label">
                    {labelCaption}
                    {showAsterisk && <span className="cdp-required"> *</span>}
                </label>
            )}

            {rangeConfigurationError && (
                <div className="cdp-configuration-error" role="alert">
                    Date Range is enabled. Configure an End Date attribute in Studio Pro.
                </div>
            )}

            {!inline && (
                <div className="cdp-input-row">
                    <button
                        type="button"
                        className={`cdp-input${hasValidationError ? " cdp-input-invalid" : ""}`}
                        disabled={disabled}
                        onClick={showPicker}
                        aria-expanded={open}
                        aria-invalid={hasValidationError}
                    >
                        <span className={displayValue ? "" : "cdp-placeholder"}>{displayValue || placeholder}</span>

                        <span aria-hidden="true">▦</span>
                    </button>

                    {clearable && (start || (rangeMode && end)) && (
                        <button
                            type="button"
                            className="cdp-clear"
                            onClick={clearValues}
                            disabled={disabled}
                            aria-label="Clear selected dates"
                        >
                            ×
                        </button>
                    )}
                </div>
            )}

            {/* Mendix validation feedback (default Mendix/Atlas markup) */}
            {startValidation && (
                <div className="alert alert-danger mx-validation-message cdp-validation-message" role="alert">
                    {startValidation}
                </div>
            )}

            {endValidation && endValidation !== startValidation && (
                <div className="alert alert-danger mx-validation-message cdp-validation-message" role="alert">
                    {endValidation}
                </div>
            )}

            {shouldShowPicker && !rangeConfigurationError && (
                <div className={inline ? "cdp-popover cdp-inline" : "cdp-popover"}>
                    <div className="cdp-picker-content">
                        {pickerType !== "Time" && renderCalendar()}

                        {showTimes && renderTimes("start")}

                        {showTimes && rangeMode && renderTimes("end")}
                    </div>
                </div>
            )}
        </div>
    );
}

function getWeekNumber(date: Date): number {
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    const dayNumber = (target.getDay() + 6) % 7;

    target.setDate(target.getDate() - dayNumber + 3);

    const firstThursday = new Date(target.getFullYear(), 0, 4);

    const firstDay = (firstThursday.getDay() + 6) % 7;

    firstThursday.setDate(firstThursday.getDate() - firstDay + 3);

    return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 24 * 60 * 60 * 1000));
}
