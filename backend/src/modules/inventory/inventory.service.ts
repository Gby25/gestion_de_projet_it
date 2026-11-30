import { pool } from '../../config/db';

type InventoryServiceErrorCode = 'PRODUCT_NOT_FOUND' | 'INSUFFICIENT_STOCK';

export class InventoryServiceError extends Error {
  constructor(
    public readonly code: InventoryServiceErrorCode,
    public readonly productName: string | null = null
  ) {
    super(code);
    this.name = 'InventoryServiceError';
  }
}

interface ConsumeProductStockInput {
  productId: string;
  projectId: string;
  workOrderId?: string | null;
  quantity: number;
  userId?: string | null;
}

export async function consumeProductStock({
  productId,
  projectId,
  workOrderId,
  quantity,
  userId,
}: ConsumeProductStockInput) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new RangeError('La quantité doit être un nombre positif');
  }

  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;

    const productResult = await client.query(
      `SELECT id, name, stock_quantity, unit_purchase_cost
       FROM products
       WHERE id = $1
       FOR UPDATE`,
      [productId]
    );

    if (productResult.rowCount === 0) {
      throw new InventoryServiceError('PRODUCT_NOT_FOUND');
    }

    const product = productResult.rows[0];
    const currentStock = Number(product.stock_quantity);
    if (!Number.isFinite(currentStock) || currentStock < 0) {
      throw new Error(`Stock invalide pour le produit ${productId}`);
    }
    if (quantity > currentStock) {
      throw new InventoryServiceError('INSUFFICIENT_STOCK', product.name);
    }

    const updatedProduct = await client.query(
      `UPDATE products
       SET stock_quantity = $1
       WHERE id = $2
       RETURNING *`,
      [currentStock - quantity, productId]
    );

    const movement = await client.query(
      `INSERT INTO stock_movements (
         product_id, project_id, work_order_id, movement_type,
         quantity, unit_cost_snapshot, created_by
       )
       VALUES ($1, $2, $3, 'OUT', $4, $5, $6)
       RETURNING *`,
      [
        productId,
        projectId,
        workOrderId ?? null,
        quantity,
        product.unit_purchase_cost ?? 0,
        userId ?? null,
      ]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    return { product: updatedProduct.rows[0], movement: movement.rows[0] };
  } catch (err) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Erreur lors du rollback du mouvement de stock :', rollbackError);
      }
    }
    throw err;
  } finally {
    client.release();
  }
}
