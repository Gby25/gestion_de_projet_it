import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';
import { computeProjectMargin } from '../../shared/utils/margin-calculator';

export async function getProjectMarginReport(projectId: string) {
  const projectRes = await pool.query('SELECT * FROM projects WHERE id = $1', [projectId]);
  if (projectRes.rowCount === 0) {
    return null;
  }

  const project = projectRes.rows[0];

  const [matRes, laborRes, extraRes] = await Promise.all([
    pool.query(
      `SELECT COALESCE(SUM(quantity * unit_cost_snapshot), 0) AS total
       FROM stock_movements
       WHERE project_id = $1 AND movement_type = 'OUT'`,
      [projectId]
    ),
    pool.query(
      `SELECT COALESCE(SUM(hours * hourly_rate_snapshot), 0) AS total
       FROM time_logs
       WHERE project_id = $1`,
      [projectId]
    ),
    pool.query(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM extra_costs
       WHERE project_id = $1`,
      [projectId]
    ),
  ]);

  const margin = computeProjectMargin({
    billedAmount: Number(project.billed_amount),
    actualMaterialCost: Number(matRes.rows[0].total),
    actualLaborCost: Number(laborRes.rows[0].total),
    actualExtraCost: Number(extraRes.rows[0].total),
    estimatedMaterialCost: Number(project.estimated_material_cost),
    estimatedLaborCost: Number(project.estimated_labor_cost),
    estimatedExtraCost: Number(project.estimated_extra_cost),
  });

  return { project, margin };
}

export const projectsRouter = Router();

// Liste des projets
projectsRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM projects ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Détail d'un projet
projectsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM projects WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Projet introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Calcul de marge d'un projet
projectsRouter.get('/:id/margin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectId = req.params.id;
    if (typeof projectId !== 'string') {
      return res.status(400).json({ message: 'Identifiant de projet invalide' });
    }
    const report = await getProjectMarginReport(projectId);
    if (!report) {
      return res.status(404).json({ message: 'Projet introuvable' });
    }
    res.json(report);
  } catch (err) {
    next(err);
  }
});

// Créer un projet
projectsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      client_id,
      site_id,
      code,
      title,
      status,
      billed_amount,
      estimated_material_cost,
      estimated_labor_cost,
      estimated_extra_cost,
    } = req.body;

    if (!client_id || !code || !title) {
      return res.status(400).json({ message: 'client_id, code et title sont requis' });
    }

    const result = await pool.query(
      `INSERT INTO projects (
         client_id, site_id, code, title, status,
         billed_amount, estimated_material_cost, estimated_labor_cost, estimated_extra_cost
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        client_id,
        site_id || null,
        code,
        title,
        status || 'PLANNED',
        billed_amount ?? 0,
        estimated_material_cost ?? 0,
        estimated_labor_cost ?? 0,
        estimated_extra_cost ?? 0,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Modifier un projet
projectsRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      site_id,
      title,
      status,
      billed_amount,
      estimated_material_cost,
      estimated_labor_cost,
      estimated_extra_cost,
    } = req.body;

    const result = await pool.query(
      `UPDATE projects
       SET site_id = COALESCE($1, site_id),
           title = COALESCE($2, title),
           status = COALESCE($3, status),
           billed_amount = COALESCE($4, billed_amount),
           estimated_material_cost = COALESCE($5, estimated_material_cost),
           estimated_labor_cost = COALESCE($6, estimated_labor_cost),
           estimated_extra_cost = COALESCE($7, estimated_extra_cost)
       WHERE id = $8
       RETURNING *`,
      [
        site_id ?? null,
        title ?? null,
        status ?? null,
        billed_amount ?? null,
        estimated_material_cost ?? null,
        estimated_labor_cost ?? null,
        estimated_extra_cost ?? null,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Projet introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Supprimer un projet
projectsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM projects WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Projet introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});