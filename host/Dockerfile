# patrickwasp.com on Wasupu's Dokploy: the Next.js export served by nginx.
#   docker build -f host/Dockerfile -t patrickwasp-site .   then: docker run --rm -p 8080:8080 patrickwasp-site
# Images are pinned by index digest, so amd64 and arm64 (the Dokploy box) build the same thing.
# The site is plain files, so it builds on the builder's own platform and is only copied into nginx.
FROM --platform=$BUILDPLATFORM node:22.23.5-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build
WORKDIR /site
# pnpm's exact version comes from package.json's packageManager field.
RUN corepack enable
COPY site/package.json site/pnpm-lock.yaml site/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY site/ ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
# The deploy workflow reads /version.txt to know the new build, not the old one, is live.
ARG GIT_SHA=dev
RUN echo "$GIT_SHA" > out/version.txt

# nginx, unprivileged (port 8080).
FROM nginxinc/nginx-unprivileged:1.30.6-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
LABEL org.opencontainers.image.source="https://github.com/patrickwasp/patrickwasp.com"
COPY host/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/out/ /usr/share/nginx/html/
EXPOSE 8080
