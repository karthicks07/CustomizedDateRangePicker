# Changelog

All notable changes to the Customized Date Range Picker widget are documented in this file.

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
