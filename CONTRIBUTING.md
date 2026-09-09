# Contributing

Thanks for improving Faker Fill.

## Local setup

Use Node.js 22.12 or later:

```bash
npm ci
npm run check
```

For a browser-level test, run `npm run test:e2e`. On Linux and macOS set `CHROME_PATH` to the Chrome or Chromium executable if it is not detected automatically.

## Pull requests

Keep pull requests focused. Include tests when changing generation, field detection, or insertion behaviour. Before opening a pull request, run `npm run check`; it type-checks the project, runs unit tests, builds the extension, and validates the package manifest.

Do not add remote scripts, analytics, or network requests. Faker Fill is intentionally local-first.
