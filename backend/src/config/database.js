'use strict';
require('dotenv').config();
const { Pool } = require('pg');

// Em produção (Render) DATABASE_URL aponta para o Neon; fallback para DB_URL ou variáveis individuais
const connectionString =
  process.env.DATABASE_URL ||
  process.env.DB_URL ||
  (process.env.DB_HOST
    ? `postgresql://${process.env.DB_USER}:${process.env.DB_PASSWORD}@${process.env.DB_HOST}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME}`
    : undefined);

// Neon e outros provedores cloud exigem SSL; rejectUnauthorized: false permite certificados auto-assinados
const sslConfig = process.env.NODE_ENV === 'production' || process.env.DATABASE_SSL === 'true'
  ? { rejectUnauthorized: false }
  : false;

const poolConfig = connectionString
  ? { connectionString, ssl: sslConfig }
  : { host: 'localhost', port: 5432, database: 'calctrabalho', user: 'calctrabalho', password: 'calctrabalho123' };

const pool = new Pool({
  ...poolConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool PostgreSQL:', err);
});

module.exports = pool;
