# Changelog

All notable changes to the Customized Date Range Picker widget are documented in this file.

## [1.3.0] - 2026-12-04

### Added
- **Quick month and year navigation.** Click the month title (for example "December 2026") above the calendar to switch views:
  - **Months view:** 12 months of the year. The arrows move one year; click the year title to go up again.
  - **Years view:** a block of 12 years (for example 2020 – 2029, plus the year before and after). The arrows move ten years.
  - Click a year to see its months, then click a month to return to the day calendar.
  - Jumping 5 years back now takes about four clicks instead of 60 clicks on the previous-month arrow.
- In the months and years views, the current month/year is outlined, the selected start/end month/year is highlighted, and months/years outside **Minimum date / Maximum date** are greyed out.
- The popup always opens on the day calendar.

### Changed
- None of the existing behaviour changed: the ‹ › arrows on the day calendar still move one month, and range selection by dragging or clicking works as before.

## [1.2.1] - 2026-11-30

### Changed
- While a date range is being selected, calendar days show the hand (pointer) cursor instead of the crosshair (+) cursor.

## [1.2.0] - 2026-11-30

### Added
- **Show asterisk** property (General tab, default off). When on, a red asterisk (*) appears after the label. It is also shown in the Studio Pro design preview.
- **Range selection by dragging** (Date range on): press on the first day and drag to the last day, then release. A live preview highlights the range while dragging.
  - Clicking also works: click the first day, then the last day.
  - Days can be picked in either order; the earlier day always becomes the start date.
  - Keyboard: press Enter or Space on the first day, then on the last day.

### Changed
- The asterisk is no longer shown automatically when Date range is on. It now follows the **Show asterisk** property only.
- The **Start date / End date** selector cards above the calendar are removed. The range is picked directly on the calendar.
- **Date and time** or **Time** with Date range on: the picker shows **Start time** and **End time** lists side by side, instead of switching between them. The popup stays open after the dates are picked so times can be chosen.
- On narrow screens the time lists move below the calendar instead of squeezing it.

### Removed
- The **Required** property. It only controlled the asterisk; use **Show asterisk** instead. After importing this version, run **Update all widgets** in Studio Pro and turn on **Show asterisk** where you had **Required** on.
- The **Start date label** and **End date label** properties are no longer shown in the picker (the selector cards are gone). They remain in the widget settings, so existing pages are unaffected.

## [1.1.0] - 2026-11-29

### Added
- Support for the Mendix **Validation feedback** activity in microflows and nanoflows
  ([docs](https://docs.mendix.com/refguide/validation-feedback/)).
  - **Date range off:** feedback given on the date (start date) attribute is shown under the picker.
  - **Date range on:** feedback given on either the start date or the end date attribute (or both) is shown under the picker. If both attributes have the same message, it is shown once.
- In range mode, the **Start** or **End** tab in the picker popover is outlined in red when its attribute has validation feedback.
- The widget now applies the **Class** and **Style** set in Studio Pro to its root element.

### Changed
- Validation messages now use the standard Mendix markup (`alert alert-danger mx-validation-message`), so they match the look of built-in Mendix input widgets and follow the app's theme.
- The widget's root element gets the `has-error` class while any of its attributes has validation feedback, so theme error styling applies.

### Notes
- Mendix clears a validation message automatically when the user selects a new value for that attribute.
- In range mode, an End date attribute must be configured, as before. Without one, the widget shows its configuration error.
- No properties were added or removed. Existing pages keep working without changes in Studio Pro.

## [1.0.4]

- Earlier release.
