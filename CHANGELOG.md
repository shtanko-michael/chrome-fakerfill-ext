# Changelog

All notable changes to this project are documented here.

## [1.0.2] - 2026-09-09

### Fixed

- Removed an installation-time storage race that could overwrite a freshly changed insertion mode with its default value.

## [1.0.1] - 2026-09-09

### Fixed

- Generation and insertion now recover automatically when the target tab was already open before the extension was installed or reloaded.
- Dynamically injected content handlers are idempotent and fall back to the focused editable element.

### Added

- Browser regression test for insertion into a pre-existing tab.

## [1.0.0] - 2026-09-09

### Added

- Manifest V3 Chrome extension with local Faker-powered data generation.
- Context-menu categories for personal, contact, location, text, business, date, and system data.
- Automatic field-type inference, Russian and English locales, and insertion-at-cursor mode.
- Unit tests, package checks, Chrome end-to-end test, GitHub Actions CI, and tag-based release automation.
