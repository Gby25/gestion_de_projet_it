import 'dotenv/config';
import { app } from './app';
import { pool } from './config/db';

const PORT = Number(process.env.PORT || 3000);

async function start() {
  await pool.query('SELECT 1');
  console.log('Connexion PostgreSQL OK');

  app.listen(PORT, () => {
    console.log(`Serveur Express démarré sur http://localhost:${PORT}`);
  });
}

start().catch(async (err: unknown) => {
  console.error('Erreur de démarrage :', err);
  await pool.end();
  process.exit(1);
});