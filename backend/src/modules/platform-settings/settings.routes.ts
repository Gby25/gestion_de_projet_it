import { Router, Request, Response, NextFunction } from 'express';
import { requireRole } from '../../middlewares/auth.middleware';
import {
  ensurePlatformSettingsSchema,
  getPlatformCountry,
  savePlatformCountry,
} from './country-settings';

export const settingsRouter = Router();

settingsRouter.use(async (_req, _res, next) => {
  try {
    await ensurePlatformSettingsSchema();
    next();
  } catch (err) {
    next(err);
  }
});

settingsRouter.get('/country', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await getPlatformCountry());
  } catch (err) {
    next(err);
  }
});

settingsRouter.put(
  '/country',
  requireRole('ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const country = await savePlatformCountry(req.body?.country_code);
      if (!country) {
        return res.status(400).json({ message: 'Code pays non pris en charge' });
      }
      res.json(country);
    } catch (err) {
      next(err);
    }
  }
);
