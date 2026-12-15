# Production image for Railway (or any Docker host).
# Builds the TanStack Start app as a Node server (Nitro "node-server" preset).

# ---- build -------------------------------------------------------------------
FROM node:22-slim AS build
WORKDIR /app

# Vite inlines VITE_* values into the browser bundle at BUILD time, so they are
# build args. Railway passes service variables to ARGs of the same name.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_PROJECT_ID
ARG VITE_AUTH_MODE=email
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID \
    VITE_AUTH_MODE=$VITE_AUTH_MODE

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN test -n "$VITE_SUPABASE_URL" -a -n "$VITE_SUPABASE_PUBLISHABLE_KEY" \
    || (echo "ERROR: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Railway Variables" && exit 1)
RUN npm test && npx vite build

# ---- runtime -----------------------------------------------------------------
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
# The server bundle is self-contained (.output). The migration runner and its
# one dependency come along for Railway's pre-deploy step (railway.json).
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/scripts/db-migrate.mjs ./scripts/db-migrate.mjs
COPY --from=build --chown=node:node /app/scripts/lib ./scripts/lib
COPY --from=build --chown=node:node /app/supabase/migrations ./supabase/migrations
COPY --from=build --chown=node:node /app/node_modules/postgres ./node_modules/postgres
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
