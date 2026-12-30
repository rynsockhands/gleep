# gleep

A picture editor that feels like Paint, with better text boxes and word art.

![gleep with a picture open](docs/screenshot.png)

## What it does

- **Text and word art:** click-to-type text boxes, a large font list, stackable bends, and effects such as outlines, shadows, glows and 3D depth
- **Pictures:** open or drop in several images, layer them, crop, retouch, and apply filters, including grain and lo-fi looks
- **Shapes and drawing:** shapes with fills and gradients, plus pencil, brush, marker and spray tools
- **Tabs and layers:** several pictures open at once, saved automatically
- **Files:** opens PNG, JPEG and other common images. Exports PNG, JPEG, WebP, PDF, TIFF, GIF and BMP, and prints

## Install on Windows

Download `gleep-setup.exe` from the Releases page and run it. The app isn't code-signed, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

gleep looks for a newer version on the Releases page when it opens, and shows an **Update** button when there is one. You can turn that off under **About gleep**.

## Run it from the source

You need [Node.js](https://nodejs.org).

```
npm install
npm start
```

To build the Windows installer, run this on a Windows PC. The result lands in `dist/`.

```
npm run dist
```

You can also open `src/index.html` directly in a browser. "Open with" from Windows and saving straight over a file need the desktop app.

## Run it with Docker

This serves the browser version, so you can use gleep from any device on your network. Create a `docker-compose.yml` with this:

```yaml
services:
  gleep:
    image: ghcr.io/rynsockhands/gleep:latest
    container_name: gleep
    ports:
      - 6969:80
    restart: unless-stopped
```

Then run `docker compose up -d` and open `http://<host>:6969`. To update, run `docker compose pull && docker compose up -d`.

- Pictures stay in the browser you made them in. Nothing is uploaded to the server, so there is no folder to mount, and your open tabs don't follow you to another device.
- There is no login, so keep it on a network you trust.
- "Open with" and saving straight over a file need the desktop app. Saving downloads a file instead.
- Browsers only allow **Copy picture to clipboard** on `localhost` or over HTTPS.

To build the image from the source instead, run `docker build -t gleep .`

## Versions

The version is shown in the gleep menu, and each release is tagged with it, such as `v1.4.0`.

| Change | Example | For |
| --- | --- | --- |
| Minor | 1.4.0 to 1.4.1 | Fixes and small changes |
| Medium | 1.4.1 to 1.5.0 | New features |
| Major | 1.5.0 to 2.0.0 | Big, stable releases |

`npm run bump minor` (or `medium`, or `major`) raises it. Then publish a release with the matching tag, and GitHub builds the installer and adds it.

## What's where

| Path | What it is |
| --- | --- |
| `src/index.html` | The whole editor: page, styles and code in one file |
| `app/` | The desktop window around it (Electron) |
| `build/` | App icon and installer settings |
| `scripts/prepare.js` | Copies the editor into the app, bundles its fonts and writes in the version |
| `scripts/bump.js` | Raises the version number |
| `Dockerfile`, `docker-compose.yml` | The browser version, served from a container. `.github/workflows/docker.yml` publishes the image |

The interface uses the Figtree and Fredoka fonts, both under the SIL Open Font License. Most other fonts in the list load from Google Fonts when picked, so they need an internet connection.
