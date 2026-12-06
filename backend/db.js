const { Pool } = require("pg");
require("dotenv").config();

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

const pool = new Pool(
  hasDatabaseUrl
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl:
          process.env.DB_SSL === "false"
            ? false
            : { rejectUnauthorized: false },
      }
    : {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || "premium_req_db",
        user: process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD || "",
      },
);

pool.on("error", (err) => {
  console.error("PostgreSQL pool xətası:", err);
});

module.exports = { pool };
