import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';

export const productsRouter = Router();

// Liste des produits (avec ?lowStock=true pour voir les articles sous le seuil)
productsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const onlyLowStock = req.query.lowStock === 'true';
    const sql = onlyLowStock
      ? 'SELECT * FROM products WHERE stock_quantity <= min_stock_alert ORDER BY name ASC'
      : 'SELECT * FROM products ORDER BY name ASC';
    const result = await pool.query(sql);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// Détail d'un produit
productsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('SELECT * FROM products WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Produit introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Créer un produit
productsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      sku,
      name,
      category,
      unit,
      stock_quantity,
      min_stock_alert,
      unit_purchase_cost,
    } = req.body;

    if (!sku || !name || !category) {
      return res.status(400).json({ message: 'sku, name et category sont requis' });
    }

    const result = await pool.query(
      `INSERT INTO products (
         sku, name, category, unit, stock_quantity, min_stock_alert, unit_purchase_cost
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        sku,
        name,
        category,
        unit || 'unit',
        stock_quantity ?? 0,
        min_stock_alert ?? 0,
        unit_purchase_cost ?? 0,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Modifier les infos / prix d'achat / seuil d'un produit
productsRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, category, unit, min_stock_alert, unit_purchase_cost } = req.body;
    const result = await pool.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           unit = COALESCE($3, unit),
           min_stock_alert = COALESCE($4, min_stock_alert),
           unit_purchase_cost = COALESCE($5, unit_purchase_cost)
       WHERE id = $6
       RETURNING *`,
      [
        name ?? null,
        category ?? null,
        unit ?? null,
        min_stock_alert ?? null,
        unit_purchase_cost ?? null,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Produit introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Entrée de stock transactionnelle (met à jour stock_quantity et trace dans stock_movements)
productsRouter.post('/:id/stock-in', async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  try {
    const { quantity, unit_cost, user_id } = req.body;
    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      return res.status(400).json({ message: 'quantity doit être supérieure à 0' });
    }

    await client.query('BEGIN');

    const prodRes = await client.query(
      'SELECT id, stock_quantity, unit_purchase_cost FROM products WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (prodRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Produit introuvable' });
    }

    const currentStock = Number(prodRes.rows[0].stock_quantity);
    const cost = unit_cost !== undefined ? Number(unit_cost) : Number(prodRes.rows[0].unit_purchase_cost);
    const newStock = currentStock + qty;

    const updatedProd = await client.query(
      `UPDATE products
       SET stock_quantity = $1,
           unit_purchase_cost = $2
       WHERE id = $3
       RETURNING *`,
      [newStock, cost, req.params.id]
    );

    const movement = await client.query(
      `INSERT INTO stock_movements (
         product_id, movement_type, quantity, unit_cost_snapshot, created_by
       )
       VALUES ($1, 'IN', $2, $3, $4)
       RETURNING *`,
      [req.params.id, qty, cost, user_id || null]
    );

    await client.query('COMMIT');
    res.status(201).json({ product: updatedProd.rows[0], movement: movement.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// Supprimer un produit
productsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Produit introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});