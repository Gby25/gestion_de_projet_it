import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const workOrdersRouter = Router();

// Liste des interventions (filtrable par ?projectId=... ou ?status=...)
workOrdersRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, status } = req.query;
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (projectId) {
      values.push(projectId);
      conditions.push(`project_id = $${values.length}`);
    }
    if (status) {
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT * FROM work_orders ${whereClause} ORDER BY scheduled_at ASC NULLS LAST, created_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Détail d'une intervention
workOrdersRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM work_orders WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Intervention introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Créer / planifier une intervention
workOrdersRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { project_id, site_id, assigned_to, type, priority, status, scheduled_at, title, description } = req.body;
    if (!project_id || !type) {
      return res
        .status(400)
        .json({ message: 'project_id et type (INSTALLATION, PREVENTIVE, CORRECTIVE) sont requis' });
    }

    const projectResult = await pool.query(
      'SELECT id, client_id, site_id FROM projects WHERE id = $1',
      [project_id]
    );
    if (projectResult.rowCount === 0) {
      return res.status(404).json({ message: 'Projet introuvable' });
    }

    const project = projectResult.rows[0] as {
      id: string;
      client_id: string;
      site_id: string | null;
    };

    let resolvedSiteId = site_id || project.site_id;

    if (!resolvedSiteId) {
      const siteResult = await pool.query(
        'SELECT id FROM sites WHERE client_id = $1 ORDER BY created_at ASC LIMIT 1',
        [project.client_id]
      );

      if ((siteResult.rowCount ?? 0) > 0) {
        resolvedSiteId = siteResult.rows[0].id;
      } else {
        const createdSite = await pool.query(
          `INSERT INTO sites (client_id, name, address)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [project.client_id, 'Site principal', 'Adresse a completer']
        );
        resolvedSiteId = createdSite.rows[0].id;
      }

      await pool.query(
        'UPDATE projects SET site_id = $1 WHERE id = $2',
        [resolvedSiteId, project.id]
      );
    }

    const result = await pool.query(
      `INSERT INTO work_orders (
         project_id, site_id, assigned_to, type, priority, status, scheduled_at, title, description
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        project_id,
        resolvedSiteId,
        assigned_to || null,
        type,
        priority || 'MEDIUM',
        status || (assigned_to ? 'ASSIGNED' : 'PLANNED'),
        scheduled_at || null,
        title || null,
        description || null,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Mettre à jour l'affectation, le statut ou le rapport d'intervention
workOrdersRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      assigned_to,
      type,
      priority,
      status,
      scheduled_at,
      report_summary,
      client_signature_name,
    } = req.body;

    const markCompleted = status === 'COMPLETED' || status === 'CLOSED';

    const result = await pool.query(
      `UPDATE work_orders
       SET assigned_to = COALESCE($1, assigned_to),
           type = COALESCE($2, type),
           priority = COALESCE($3, priority),
           status = COALESCE($4, status),
           scheduled_at = COALESCE($5, scheduled_at),
           report_summary = COALESCE($6, report_summary),
           client_signature_name = COALESCE($7, client_signature_name),
           completed_at = CASE WHEN $8 THEN COALESCE(completed_at, NOW()) ELSE completed_at END
       WHERE id = $9
       RETURNING *`,
      [
        assigned_to ?? null,
        type ?? null,
        priority ?? null,
        status ?? null,
        scheduled_at ?? null,
        report_summary ?? null,
        client_signature_name ?? null,
        markCompleted,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Intervention introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Supprimer une intervention
workOrdersRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM work_orders WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Intervention introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});