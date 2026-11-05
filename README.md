# FW Cat

A BUSY Bar app that shows the latest open issues and pull requests in [busy-app/busybar-firmware](https://github.com/busy-app/busybar-firmware).

- Front display: the cat and the title, then the five newest issues and PRs one by one, with the title scrolling.
- Back display: the animated cat.
- Data comes from the GitHub REST API without a token, every 10 minutes.
- OK shows the next item, Back closes the app.

The app is in `src/`: `main.js`, `appmeta/` and `animations/`. Screenshots for the catalog are in `screenshots/`.

## Build and install

Connect the bar over USB, then:

```sh
npm ci
npx busy-cli build
npx busy-cli app install
npx busy-cli app run
```
