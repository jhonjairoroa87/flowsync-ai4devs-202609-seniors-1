# syntax=docker/dockerfile:1
#
# Imagen de la API de FlowSync. Se construye desde la raíz con `make image`.
#
# Sin ENV ni ARG con valor: toda la configuración (NODE_ENV, APP_KEY, DB_*...)
# entra al arrancar el contenedor, nunca al construir la imagen.

# ---------------------------------------------------------------------------
# Construcción: todas las dependencias y `node ace build`, que deja la
# aplicación compilada en build/ con su package.json y su package-lock.json.
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build

WORKDIR /app

# Primero solo los manifiestos, para que la capa de `npm ci` se reutilice
# mientras no cambien las dependencias.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# Final: solo build/ y sus dependencias de producción, como documenta AdonisJS
# su despliegue. Ni el código fuente, ni las devDependencies, ni ningún .env.
# ---------------------------------------------------------------------------
FROM node:24-alpine AS production

WORKDIR /app

# Se copia e instala como root y se ejecuta como `node`: el usuario del proceso
# no puede reescribir el código ni las dependencias que corre.
COPY --from=build /app/build ./
RUN npm ci --omit=dev && npm cache clean --force

USER node

EXPOSE 3333

CMD ["node", "bin/server.js"]
