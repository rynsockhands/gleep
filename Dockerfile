# The browser version of gleep. The first stage bundles the interface fonts, the second serves the page.
# The result is the same files for every processor, so the first stage always runs on the builder's own.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /gleep
COPY package.json package-lock.json ./
# --ignore-scripts skips the Electron download, which only the desktop app needs
RUN npm ci --ignore-scripts
COPY scripts ./scripts
COPY src ./src
RUN node scripts/prepare.js
# Browsers check for a new version on every visit, so an update shows up right away
RUN echo 'expires -1;' > gleep.conf

FROM nginx:stable-alpine
COPY --from=build /gleep/gleep.conf /etc/nginx/conf.d/
COPY --from=build /gleep/app/web /usr/share/nginx/html
# Browsers ask for these two names on their own, so the page needs no icon links
COPY build/icon.ico /usr/share/nginx/html/favicon.ico
COPY app/icon.png /usr/share/nginx/html/apple-touch-icon.png
EXPOSE 80
