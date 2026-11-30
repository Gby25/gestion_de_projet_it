import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { clientsRouter } from './modules/clients/clients.routes';
import { sitesRouter } from './modules/clients/sites.routes';
import { productsRouter } from './modules/inventory/products.routes';
import { projectsRouter } from './modules/projects/project.routes';
import { workOrdersRouter } from './modules/work-orders/work-orders.routes';
import { extraCostsRouter } from './modules/field-reports/extra-costs.routes';
import { timeLogsRouter } from './modules/field-reports/time-logs.routes';
import { stockMovementsRouter } from './modules/inventory/stock-movements.routes';
import { authRouter } from './modules/auth/auth.routes';
import { requireAuth, requireRole } from './middlewares/auth.middleware';
import { quotesRouter } from './modules/quotes/quotes.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { settingsRouter } from './modules/platform-settings/settings.routes';

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', database: 'gestion_it' });
});

// Routes d'authentification
app.use('/api/auth', authRouter);

// Routes protégées par JWT
app.use('/api/clients', requireAuth, requireRole('ADMIN', 'PLANNER'), clientsRouter);
app.use('/api/sites', requireAuth, requireRole('ADMIN', 'PLANNER'), sitesRouter);
app.use('/api/products', requireAuth, productsRouter);
app.use('/api/stock-movements', requireAuth, stockMovementsRouter);
app.use('/api/projects', requireAuth, projectsRouter);
app.use('/api/work-orders', requireAuth, workOrdersRouter);
app.use('/api/time-logs', requireAuth, timeLogsRouter);
app.use('/api/extra-costs', requireAuth, extraCostsRouter);
app.use('/api/quotes', requireAuth, requireRole('ADMIN', 'PLANNER'), quotesRouter);
app.use('/api/dashboard', requireAuth, dashboardRouter);
app.use('/api/settings', requireAuth, settingsRouter);

app.use((req: Request, res: Response) => {
  res.status(404).json({ message: `Route introuvable : ${req.method} ${req.originalUrl}` });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Erreur serveur :', err);
  const status =
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
      ? err.status
      : 500;
  res
    .status(status)
    .json({ message: status === 500 ? 'Erreur interne du serveur' : 'Requête invalide' });
});