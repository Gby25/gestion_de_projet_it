import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { consumeProductStock, InventoryServiceError } from './inventory.service';
import { pool } from '../../config/db';

export const stockMovementsRouter = Router();

// Lister les mouvements de stock (filtrable par ?projectId=... ou ?productId=...)
stockMovementsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { projectId, productId } = req.query;
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (projectId) {
      values.push(projectId);
      conditions.push(`sm.project_id = $${values.length}`);
    }
    if (productId) {
      values.push(productId);
      conditions.push(`sm.product_id = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT sm.*, p.sku, p.name AS product_name, p.unit
       FROM stock_movements sm
       JOIN products p ON p.id = sm.product_id
       ${whereClause}
       ORDER BY sm.created_at DESC`,
      values
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Consommer du matériel sur un projet / une intervention
stockMovementsRouter.post('/consume', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { product_id, project_id, work_order_id, quantity, user_id } = req.body ?? {};
    const qty = Number(quantity);

    if (!product_id || !project_id || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({
        message: 'product_id, project_id et quantity (> 0) sont requis',
      });
    }

    const result = await consumeProductStock({
      productId: product_id,
      projectId: project_id,
      workOrderId: work_order_id,
      quantity: qty,
      userId: user_id,
    });

    res.status(201).json(result);
  } catch (err: unknown) {
    if (err instanceof InventoryServiceError && err.code === 'PRODUCT_NOT_FOUND') {
      return res.status(404).json({ message: 'Produit introuvable' });
    }
    if (err instanceof InventoryServiceError && err.code === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({
        message: `Stock insuffisant pour : ${err.productName}`,
      });
    }
    next(err);
  }
});