import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const clientsRouter = Router();

// Liste des clients (avec optionnellement leurs sites)
clientsRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM clients ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Détail d'un client + ses sites
clientsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const clientRes = await pool.query('SELECT * FROM clients WHERE id = $1', [req.params.id]);
    if (clientRes.rowCount === 0) {
      return res.status(404).json({ message: 'Client introuvable' });
    }
    const sitesRes = await pool.query(
      'SELECT * FROM sites WHERE client_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );
    res.json({ ...clientRes.rows[0], sites: sitesRes.rows });
  } catch (err) {
    next(err);
  }
});

// Créer un client
clientsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, phone, email } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Le nom du client (name) est requis' });
    }
    const result = await pool.query(
      `INSERT INTO clients (name, phone, email)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, phone || null, email || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Modifier un client
clientsRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, phone, email } = req.body;
    const result = await pool.query(
      `UPDATE clients
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           email = COALESCE($3, email)
       WHERE id = $4
       RETURNING *`,
      [name ?? null, phone ?? null, email ?? null, req.params.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Client introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Supprimer un client
clientsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM clients WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Client introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});