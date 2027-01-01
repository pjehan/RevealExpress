# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/).

## [2.3.1] - 2027-01-01

### Fixed

- Spectators following the presenter now see the same fragments: only the slide changes were shared, so the audience stayed on the first step of the slide until the next one.

## [2.3.0] - 2027-01-01

### Added

- Optional content for a slide: a `<dialog class="more-info" data-title="…">` written in a slide is opened with a button displayed in the bottom left corner. Older versions ignore it, since browsers hide closed dialogs.

## [2.2.0] - 2026-12-29

### Added

- The reveal.js [zoom plugin](https://revealjs.com/zoom/) is enabled: Alt + click (Ctrl + click on Linux) zooms in on an element, and the same shortcut zooms out. The `zoomKey` and `zoomLevel` options can be set in the `revealjs` key of the configuration.

## [2.1.1] - 2026-10-14

### Fixed

- PrismJS line highlighting (`data-line`) is now correct in every slideshow:
  - With `data-start`, `data-line` uses the displayed line numbers: RevealExpress sets `data-line-offset` before the `loaded` event, unless it is already set (previously, ranges beyond the length of the block were silently ignored).
  - The highlights of the slides hidden at load had no height: they are measured again each time a slide is displayed (needs Prism's `line-highlight` plugin, bundled by the slideshow).
  - The highlights no longer have a hard-coded 20px top margin, which shifted them whenever the `<pre>` padding was not 20px: Prism's own `1em` margin applies again.

## [2.1.0] - 2026-10-02

### Changed

- In presenter mode, a quiz can no longer be answered: its submit button is replaced by a button showing or hiding the participants' results, which are hidden by default.
- Quiz options are displayed as rounded cards with a visible selection border, and the number of answers is shown in a badge.

## [2.0.1] - 2026-09-18

### Fixed

- Process managers loading the command with `require()`, such as pm2, failed with `ERR_REQUIRE_ESM` or `ERR_REQUIRE_ASYNC_MODULE`: the command is now a CommonJS entry point that imports the ES modules of the package.

## [2.0.0] - 2026-09-17

### Breaking changes

- Node.js 22.12 or later is required.
- The slideshow and the WebSocket server now share a single port: the `portws` option is removed (ignored if still set), and `event.detail.config` no longer contains `portws`.
- Command line arguments now take precedence over `slideshow.config.js` (the file used to override them).
- reveal.js is upgraded from 2.x to 6: the default style, controls and progress bar look slightly different, and `event.detail.Reveal` exposes the [reveal.js 6 API](https://revealjs.com/api/).
- Scripts listed in `javascripts` now run before the slideshow is initialized: wait for the `loaded` event before using the slideshow.
- HTTP requests and WebSocket connections are no longer logged.

### Added

- Spectators enabling auto slide immediately go to the presenter's current slide.
- The presenter password is asked in a masked field instead of a browser prompt.
- Presenter mode is remembered until the browser tab is closed.
- `--no-open` option to avoid opening a browser at startup (e.g. on a server).
- `lang` option for the page language (default: `fr`).
- `slideshow.config.js` can be written as an ES module (`export default`).
- The toolbar and quiz can be used with the keyboard.

### Changed

- Rewritten in TypeScript: React 19 client built with Vite, Express 5 and socket.io 4 server.
- Runtime dependencies are reduced to Express, socket.io, yargs and open.
- `true` and `false` values of `--revealjs.*` options are parsed as booleans.

### Fixed

- The presenter password was exposed by the configuration endpoint and printed in the server logs.
- Ports defined in `slideshow.config.js` were ignored.
- A presenter switching back to spectator mode kept broadcasting slide changes.
- The quiz could crash on the presenter screen when receiving an unknown answer.

### Removed

- Automatic presenter detection based on WebRTC, which no longer works in modern browsers: presenter mode requires the password.

## 1.3.2 and earlier

See the [commit history](https://github.com/pjehan/RevealExpress/commits/master).
