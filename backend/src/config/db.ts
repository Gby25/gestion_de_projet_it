import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

// Charge le .env à la racine du projet (api_gestion/.env) même si lancé depuis backend/dist
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const pool = new Pool({
  host: process.env.DB_HOST || process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.DB_PORT || process.env.POSTGRES_PORT || 5432),
  database: process.env.DB_NAME || process.env.POSTGRES_DB || 'gestion_it',
  user: process.env.DB_USER || process.env.POSTGRES_USER || 'postgres',
  password: String(process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD ?? ''),
});