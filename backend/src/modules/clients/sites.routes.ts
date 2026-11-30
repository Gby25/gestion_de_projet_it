import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const sitesRouter = Router();

// Liste des sites (filtrable par ?clientId=...)
sitesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { clientId } = req.query;
    if (clientId) {
      const result = await pool.query(
        'SELECT * FROM sites WHERE client_id = $1 ORDER BY created_at DESC',
        [clientId]
      );
      return res.json(result.rows);
    }
    const result = await pool.query('SELECT * FROM sites ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Détail d'un site
sitesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM sites WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Site introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Créer un site pour un client
sitesRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { client_id, name, address, access_notes } = req.body;
    if (!client_id || !name || !address) {
      return res
        .status(400)
        .json({ message: 'client_id, name et address sont requis' });
    }
    const result = await pool.query(
      `INSERT INTO sites (client_id, name, address, access_notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [client_id, name, address, access_notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Modifier un site
sitesRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, address, access_notes } = req.body;
    const result = await pool.query(
      `UPDATE sites
       SET name = COALESCE($1, name),
           address = COALESCE($2, address),
           access_notes = COALESCE($3, access_notes)
       WHERE id = $4
       RETURNING *`,
      [name ?? null, address ?? null, access_notes ?? null, req.params.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Site introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Supprimer un site
sitesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM sites WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Site introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});