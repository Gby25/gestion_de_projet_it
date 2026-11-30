import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';
import { requireRole } from '../../middlewares/auth.middleware';

export const dashboardRouter = Router();

const activeWorkOrderStatuses = ['OPEN', 'PLANNED', 'ASSIGNED', 'IN_PROGRESS'];

dashboardRouter.get(
  '/technical',
  requireRole('ADMIN', 'PLANNER'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [projectsResult, workOrdersResult, stockResult, techniciansResult, kpisResult] =
        await Promise.all([
          pool.query(`
            WITH costs AS (
              SELECT p.id,
                     COALESCE((
                       SELECT SUM(sm.quantity * sm.unit_cost_snapshot)
                       FROM stock_movements sm
                       WHERE sm.project_id = p.id AND sm.movement_type = 'OUT'
                     ), 0) AS material_cost,
                     COALESCE((
                       SELECT SUM(tl.hours * tl.hourly_rate_snapshot)
                       FROM time_logs tl
                       WHERE tl.project_id = p.id
                     ), 0) AS labor_cost,
                     COALESCE((
                       SELECT SUM(ec.amount)
                       FROM extra_costs ec
                       WHERE ec.project_id = p.id
                     ), 0) AS extra_cost
              FROM projects p
            )
            SELECT p.id, p.code, p.title, p.status,
                   p.billed_amount::float8 AS billed_amount,
                   (p.estimated_material_cost + p.estimated_labor_cost + p.estimated_extra_cost)::float8
                     AS estimated_total_cost,
                   (c.material_cost + c.labor_cost + c.extra_cost)::float8 AS actual_total_cost,
                   (p.billed_amount - c.material_cost - c.labor_cost - c.extra_cost)::float8
                     AS actual_margin_amount,
                   CASE WHEN p.billed_amount = 0 THEN 0
                     ELSE ((p.billed_amount - c.material_cost - c.labor_cost - c.extra_cost)
                           / p.billed_amount * 100)::float8
                   END AS actual_margin_rate
            FROM projects p
            JOIN costs c ON c.id = p.id
            ORDER BY CASE WHEN p.status IN ('IN_PROGRESS', 'ON_HOLD') THEN 0 ELSE 1 END,
                     p.created_at DESC
          `),
          pool.query(
            `SELECT wo.id, wo.title, wo.status, wo.scheduled_at,
                    p.code AS project_code, p.title AS project_title,
                    assigned.full_name AS assigned_technician_name,
                    COALESCE(workers.workers_names, '') AS workers_names
             FROM work_orders wo
             JOIN projects p ON p.id = wo.project_id
             LEFT JOIN users assigned ON assigned.id = wo.assigned_to
             LEFT JOIN LATERAL (
               SELECT STRING_AGG(DISTINCT u.full_name, ', ' ORDER BY u.full_name) AS workers_names
               FROM time_logs tl
               JOIN users u ON u.id = tl.user_id
               WHERE tl.work_order_id = wo.id
             ) workers ON TRUE
             ORDER BY CASE WHEN wo.status IN ('OPEN', 'PLANNED', 'ASSIGNED', 'IN_PROGRESS') THEN 0 ELSE 1 END,
                      wo.scheduled_at ASC NULLS LAST, wo.created_at DESC
             LIMIT 12`
          ),
          pool.query(
            `SELECT id, sku, name, stock_quantity::float8 AS stock_quantity,
                    min_stock_alert::float8 AS min_stock_alert
             FROM products
             WHERE stock_quantity <= min_stock_alert
             ORDER BY stock_quantity ASC, name ASC`
          ),
          pool.query(
            `SELECT u.id, u.full_name,
                    COALESCE(SUM(tl.hours), 0)::float8 AS total_hours,
                    COUNT(DISTINCT tl.work_order_id)::int AS work_orders_touched
             FROM users u
             LEFT JOIN time_logs tl ON tl.user_id = u.id
             WHERE u.role = 'TECHNICIAN' AND u.is_active = TRUE
             GROUP BY u.id, u.full_name
             ORDER BY total_hours DESC, u.full_name ASC`
          ),
          pool.query(
            `WITH project_costs AS (
               SELECT p.id, p.billed_amount,
                      COALESCE((SELECT SUM(sm.quantity * sm.unit_cost_snapshot)
                                FROM stock_movements sm
                                WHERE sm.project_id = p.id AND sm.movement_type = 'OUT'), 0)
                      + COALESCE((SELECT SUM(tl.hours * tl.hourly_rate_snapshot)
                                  FROM time_logs tl WHERE tl.project_id = p.id), 0)
                      + COALESCE((SELECT SUM(ec.amount)
                                  FROM extra_costs ec WHERE ec.project_id = p.id), 0)
                        AS actual_cost
               FROM projects p
             )
             SELECT
               (SELECT COUNT(*)::int FROM projects WHERE status IN ('IN_PROGRESS', 'ON_HOLD'))
                 AS active_projects,
               (SELECT COUNT(*)::int FROM work_orders
                WHERE status = ANY($1::text[])) AS open_work_orders,
               COALESCE((SELECT SUM(billed_amount) FROM project_costs), 0)::float8 AS total_billed,
               COALESCE((SELECT SUM(actual_cost) FROM project_costs), 0)::float8 AS total_actual_cost,
               COALESCE((SELECT SUM(billed_amount - actual_cost) FROM project_costs), 0)::float8
                 AS actual_margin_amount,
               CASE WHEN COALESCE((SELECT SUM(billed_amount) FROM project_costs), 0) = 0 THEN 0
                 ELSE (COALESCE((SELECT SUM(billed_amount - actual_cost) FROM project_costs), 0)
                       / (SELECT SUM(billed_amount) FROM project_costs) * 100)::float8
               END AS actual_margin_rate,
               COALESCE((SELECT SUM(hours) FROM time_logs), 0)::float8 AS total_hours,
               (SELECT COUNT(*)::int FROM products
                WHERE stock_quantity <= min_stock_alert) AS low_stock_count`,
            [activeWorkOrderStatuses]
          ),
        ]);

      res.json({
        kpis: kpisResult.rows[0],
        projects: projectsResult.rows,
        work_orders: workOrdersResult.rows,
        low_stock_products: stockResult.rows,
        technicians: techniciansResult.rows,
      });
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  '/technician',
  requireRole('TECHNICIAN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `SELECT wo.id, wo.title, wo.status, wo.scheduled_at,
                p.code AS project_code, p.title AS project_title,
                assigned.full_name AS assigned_technician_name,
                COALESCE(workers.workers_names, '') AS workers_names
         FROM work_orders wo
         JOIN projects p ON p.id = wo.project_id
         LEFT JOIN users assigned ON assigned.id = wo.assigned_to
         LEFT JOIN LATERAL (
           SELECT STRING_AGG(DISTINCT u.full_name, ', ' ORDER BY u.full_name) AS workers_names
           FROM time_logs tl
           JOIN users u ON u.id = tl.user_id
           WHERE tl.work_order_id = wo.id
         ) workers ON TRUE
         WHERE wo.status = ANY($2::text[])
           AND (wo.assigned_to = $1 OR EXISTS (
             SELECT 1 FROM time_logs own_logs
             WHERE own_logs.work_order_id = wo.id AND own_logs.user_id = $1
           ))
         ORDER BY wo.scheduled_at ASC NULLS LAST, wo.created_at DESC`,
        [req.user!.id, activeWorkOrderStatuses]
      );
      res.json({ work_orders: result.rows });
    } catch (err) {
      next(err);
    }
  }
);
