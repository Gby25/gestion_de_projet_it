import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const timeLogsRouter = Router();

// Lister les temps passés (filtrable par ?projectId=... ou ?workOrderId=...)
timeLogsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, workOrderId } = req.query;
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (projectId) {
      values.push(projectId);
      conditions.push(`tl.project_id = $${values.length}`);
    }
    if (workOrderId) {
      values.push(workOrderId);
      conditions.push(`tl.work_order_id = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT tl.*, u.full_name AS technician_name
       FROM time_logs tl
       LEFT JOIN users u ON u.id = tl.user_id
       ${whereClause}
       ORDER BY tl.worked_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Enregistrer des heures sur un projet / intervention
timeLogsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { project_id, work_order_id, user_id, hours, hourly_rate_snapshot, worked_at } = req.body;
    const parsedHours = Number(hours);

    if (!project_id || !user_id || !parsedHours || parsedHours <= 0) {
      return res.status(400).json({
        message: 'project_id, user_id et hours (> 0) sont requis',
      });
    }

    let rate = hourly_rate_snapshot !== undefined ? Number(hourly_rate_snapshot) : NaN;

    if (Number.isNaN(rate)) {
      const userRes = await pool.query('SELECT hourly_cost FROM users WHERE id = $1', [user_id]);
      if (userRes.rowCount === 0) {
        return res.status(404).json({ message: 'Utilisateur / technicien introuvable' });
      }
      rate = Number(userRes.rows[0].hourly_cost) || 0;
    }

    const result = await pool.query(
      `INSERT INTO time_logs (
         project_id, work_order_id, user_id, hours, hourly_rate_snapshot, worked_at
       )
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE))
       RETURNING *`,
      [project_id, work_order_id || null, user_id, parsedHours, rate, worked_at || null]
    );

    const log = result.rows[0];
    res.status(201).json({
      ...log,
      labor_cost: Number(log.hours) * Number(log.hourly_rate_snapshot),
    });
  } catch (err) {
    next(err);
  }
});

// Supprimer une ligne de temps
timeLogsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM time_logs WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Entrée de temps introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});