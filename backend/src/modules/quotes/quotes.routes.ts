import { Router, Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db';
import { getPlatformCountry, ensurePlatformSettingsSchema } from '../platform-settings/country-settings';

export const quotesRouter = Router();

export async function ensureQuotesSchema() {
  await ensurePlatformSettingsSchema();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS quotes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      quote_number VARCHAR(50) UNIQUE NOT NULL,
      country_code VARCHAR(2) NOT NULL DEFAULT 'CM',
      currency_code VARCHAR(3) NOT NULL DEFAULT 'XAF',
      currency_symbol VARCHAR(10) NOT NULL DEFAULT 'FCFA',
      project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
      client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
      title VARCHAR(255) NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
      valid_until DATE,
      subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
      tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
      tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      total NUMERIC(12,2) NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('ALTER TABLE quotes ADD COLUMN IF NOT EXISTS country_code VARCHAR(2) NOT NULL DEFAULT \'CM\'');
  await pool.query('ALTER TABLE quotes ADD COLUMN IF NOT EXISTS currency_code VARCHAR(3) NOT NULL DEFAULT \'XAF\'');
  await pool.query('ALTER TABLE quotes ADD COLUMN IF NOT EXISTS currency_symbol VARCHAR(10) NOT NULL DEFAULT \'FCFA\'');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS quote_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      quote_id UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      product_id UUID REFERENCES products(id) ON DELETE SET NULL,
      description VARCHAR(255) NOT NULL,
      quantity NUMERIC(12,3) NOT NULL DEFAULT 1,
      unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      total NUMERIC(12,2) NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_quotes_project_id ON quotes(project_id)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_quote_items_quote_id ON quote_items(quote_id)');
}

async function generateQuoteNumber(): Promise<string> {
  const result = await pool.query(
    `SELECT COALESCE(MAX(CAST(SPLIT_PART(quote_number, '-', 3) AS INTEGER)), 0) + 1 AS next_number
     FROM quotes
     WHERE quote_number LIKE $1`,
    [`DEV-${new Date().getFullYear()}-%`]
  );
  return `DEV-${new Date().getFullYear()}-${String(result.rows[0].next_number).padStart(4, '0')}`;
}

quotesRouter.use(async (_req, _res, next) => {
  try {
    await ensureQuotesSchema();
    next();
  } catch (err) {
    next(err);
  }
});

quotesRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query(`
      SELECT q.*, c.name AS client_name, p.code AS project_code, p.title AS project_title
      FROM quotes q
      LEFT JOIN clients c ON c.id = q.client_id
      LEFT JOIN projects p ON p.id = q.project_id
      ORDER BY q.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

quotesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const quoteResult = await pool.query('SELECT * FROM quotes WHERE id = $1', [req.params.id]);
    if ((quoteResult.rowCount ?? 0) === 0) {
      return res.status(404).json({ message: 'Devis introuvable' });
    }
    const itemsResult = await pool.query(
      'SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position ASC',
      [req.params.id]
    );
    res.json({ ...quoteResult.rows[0], items: itemsResult.rows });
  } catch (err) {
    next(err);
  }
});

quotesRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  const client = await pool.connect();
  try {
    const {
      project_id,
      client_id,
      title,
      status,
      valid_until,
      notes,
      items,
    } = req.body;

    if (!title || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'title et au moins une ligne de devis sont requis' });
    }

    const country = await getPlatformCountry();

    const normalizedItems = items.map((item: {
      product_id?: string;
      description?: string;
      quantity?: number;
      unit_price?: number;
    }, position: number) => {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      if (!item.description?.trim() || !Number.isFinite(quantity) || quantity <= 0 ||
          !Number.isFinite(unitPrice) || unitPrice < 0) {
        throw Object.assign(new Error('Ligne de devis invalide'), { status: 400 });
      }
      return {
        product_id: item.product_id || null,
        description: item.description.trim(),
        quantity,
        unit_price: unitPrice,
        total: quantity * unitPrice,
        position,
      };
    });

    await client.query('BEGIN');
    const quoteNumber = await generateQuoteNumber();
    const subtotal = normalizedItems.reduce((sum, item) => sum + item.total, 0);
    const normalizedTaxRate = country.tax_rate;
    const taxAmount = subtotal * normalizedTaxRate / 100;
    const total = subtotal + taxAmount;

    const quoteResult = await client.query(
      `INSERT INTO quotes (
         quote_number, country_code, currency_code, currency_symbol,
         project_id, client_id, title, status, valid_until,
         subtotal, tax_rate, tax_amount, total, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        quoteNumber,
        country.country_code,
        country.currency_code,
        country.currency_symbol,
        project_id || null,
        client_id || null,
        title.trim(),
        status || 'DRAFT',
        valid_until || null,
        subtotal,
        normalizedTaxRate,
        taxAmount,
        total,
        notes?.trim() || null,
      ]
    );

    const quote = quoteResult.rows[0];
    for (const item of normalizedItems) {
      await client.query(
        `INSERT INTO quote_items (
           quote_id, product_id, description, quantity, unit_price, total, position
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [quote.id, item.product_id, item.description, item.quantity, item.unit_price, item.total, item.position]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ ...quote, items: normalizedItems });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

quotesRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, title, valid_until, tax_rate, notes } = req.body;
    const result = await pool.query(
      `UPDATE quotes
       SET status = COALESCE($1, status),
           title = COALESCE($2, title),
           valid_until = COALESCE($3, valid_until),
           tax_rate = COALESCE($4, tax_rate),
           notes = COALESCE($5, notes),
           tax_amount = subtotal * COALESCE($4, tax_rate) / 100,
           total = subtotal + subtotal * COALESCE($4, tax_rate) / 100,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        status ?? null,
        title?.trim() || null,
        valid_until ?? null,
        tax_rate !== undefined ? Number(tax_rate) : null,
        notes ?? null,
        req.params.id,
      ]
    );
    if ((result.rowCount ?? 0) === 0) {
      return res.status(404).json({ message: 'Devis introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

quotesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query('DELETE FROM quotes WHERE id = $1 RETURNING id', [req.params.id]);
    if ((result.rowCount ?? 0) === 0) {
      return res.status(404).json({ message: 'Devis introuvable' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
