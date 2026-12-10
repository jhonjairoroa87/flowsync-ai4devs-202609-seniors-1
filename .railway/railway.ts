import {
  defineRailway,
  github,
  image,
  preserve,
  project,
  service,
  volume,
} from "railway/iac";

// Repositorio desde el que Railway construye la API. Quien despliegue desde su
// fork cambia solo esta línea.
const REPO = "LIDR-academy/flowsync-ai4devs-fundacional";

export default defineRailway(() => {
  // Datos de PostgreSQL: sobreviven a cada nuevo despliegue de `db`.
  const dbData = volume("db-data");

  // La misma imagen que `compose.yaml` en local (PostgreSQL 17 con pgvector),
  // no el `postgres()` gestionado de Railway, que va en otra versión mayor.
  const db = service("db", {
    source: image("pgvector/pgvector:pg17"),
    volumeMounts: {
      "/var/lib/postgresql/data": dbData,
    },
    env: {
      POSTGRES_USER: "flowsync",
      POSTGRES_DB: "flowsync",
      // Se conserva el valor que tenga en Railway; nunca se escribe aquí.
      POSTGRES_PASSWORD: preserve(),
      // Un volumen recién montado trae `lost+found` en su raíz, e initdb se niega
      // a usar un directorio que no está vacío: los datos van a un subdirectorio.
      PGDATA: "/var/lib/postgresql/data/pgdata",
    },
  });

  // La API de backend/: Railway encuentra backend/Dockerfile en el directorio raíz.
  const api = service("api", {
    source: github(REPO, { branch: "main", rootDirectory: "backend" }),
    // `GET /` responde sin autenticación.
    healthcheck: "/",
    // Si las migraciones fallan, el despliegue se detiene y no arranca la nueva
    // versión. `--force` porque Lucid no migra en producción sin él.
    preDeploy: "node ace migration:run --force",
    env: {
      NODE_ENV: "production",
      PORT: "3333",
      HOST: "0.0.0.0",
      LOG_LEVEL: "info",
      SESSION_DRIVER: "cookie",

      // Red privada del proyecto: el dominio interno de `db` y su puerto de
      // contenedor, no uno publicado.
      DB_HOST: db.env.RAILWAY_PRIVATE_DOMAIN,
      DB_PORT: "5432",
      // Referencias a las variables de `db`, no copias: si cambian allí, la API
      // las recibe en su siguiente despliegue.
      DB_USER: db.env.POSTGRES_USER,
      DB_DATABASE: db.env.POSTGRES_DB,
      DB_PASSWORD: db.env.POSTGRES_PASSWORD,

      // Se conservan los valores que tengan en Railway; nunca se escriben aquí.
      APP_URL: preserve(),
      APP_KEY: preserve(),
    },
  });

  return project("flowsync", {
    resources: [db, dbData, api],
  });
});
