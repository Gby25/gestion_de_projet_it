import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const extraCostsRouter = Router();

// Lister les frais annexes (filtrable par ?projectId=... ou ?workOrderId=...)
extraCostsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, workOrderId } = req.query;
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (projectId) {
      values.push(projectId);
      conditions.push(`project_id = $${values.length}`);
    }
    if (workOrderId) {
      values.push(workOrderId);
      conditions.push(`work_order_id = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT * FROM extra_costs ${whereClause} ORDER BY created_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Ajouter un frais annexe
extraCostsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { project_id, work_order_id, label, amount, is_billable_to_client } = req.body;
    const parsedAmount = Number(amount);

    if (!project_id || !label || Number.isNaN(parsedAmount) || parsedAmount < 0) {
      return res.status(400).json({
        message: 'project_id, label et amount (>= 0) sont requis',
      });
    }

    const result = await pool.query(
      `INSERT INTO extra_costs (
         project_id, work_order_id, label, amount, is_billable_to_client
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        project_id,
        work_order_id || null,
        label,
        parsedAmount,
        Boolean(is_billable_to_client),
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Supprimer un frais annexe
extraCostsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM extra_costs WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Frais annexe introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});