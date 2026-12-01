# Bold IDP web client (React + Vite), served by nginx.
# The API is reached through the same origin: nginx forwards /api and /health to the server container,
# so the browser needs no CORS setup and no server URL is baked into the build.

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

# Empty API base URL = call the API on the same origin (/api/v1/...). Override only for a separate API host.
# The app always uses the server; built-in sample data is used only with VITE_BOLD_IDP_USE_MOCKS=true (demos without a server).
ARG VITE_BOLD_IDP_API_BASE_URL=""
ARG VITE_BOLD_IDP_PDF_VIEWER_SERVICE_URL=""
ARG VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL="https://cdn.syncfusion.com/ej2/35.1.37/dist/ej2-pdfviewer-lib"
ENV VITE_BOLD_IDP_API_BASE_URL=$VITE_BOLD_IDP_API_BASE_URL \
    VITE_BOLD_IDP_PDF_VIEWER_SERVICE_URL=$VITE_BOLD_IDP_PDF_VIEWER_SERVICE_URL \
    VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL=$VITE_BOLD_IDP_PDF_VIEWER_RESOURCE_URL

# Bundle only; type-checking and linting run in CI (npm run local-test).
RUN npx vite build

# ---------- runtime ----------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html
# Address of the API container; override with -e BOLDIDP_API_UPSTREAM=http://host:port
ENV BOLDIDP_API_UPSTREAM=http://api:8080 \
    BOLDIDP_MAX_UPLOAD_SIZE=100m
EXPOSE 80
