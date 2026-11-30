import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../../config/db';
import { requireAuth, requireRole } from '../../middlewares/auth.middleware';
import type { UserRole } from '../../middlewares/auth.middleware';

export const authRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '7d') as NonNullable<
  jwt.SignOptions['expiresIn']
>;
const VALID_ROLES: UserRole[] = ['ADMIN', 'PLANNER', 'TECHNICIAN'];

// Connexion
authRouter.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body ?? {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email et mot de passe requis' });
    }

    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role, hourly_cost, is_active
       FROM users
       WHERE LOWER(email) = LOWER($1)`,
      [String(email).trim()]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const isValidPassword = await bcrypt.compare(String(password), user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const payload = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role as UserRole,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        hourly_cost: Number(user.hourly_cost),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Créer un utilisateur (le 1er utilisateur de la base peut s'enregistrer en ADMIN ; ensuite réservé à ADMIN)
authRouter.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { full_name, email, password, role, hourly_cost } = req.body ?? {};

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'full_name, email et password sont requis' });
    }

    const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM users');
    const isFirstUser = countRes.rows[0].total === 0;

    if (!isFirstUser) {
      // Vérifie manuellement si un token ADMIN est fourni
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(403).json({
          message: 'Seul un administrateur peut créer de nouveaux comptes utilisateur',
        });
      }
      try {
        const decoded = jwt.verify(authHeader.slice(7).trim(), JWT_SECRET) as { role?: UserRole };
        if (decoded.role !== 'ADMIN') {
          return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
        }
      } catch {
        return res.status(401).json({ message: 'Token invalide' });
      }
    }

    const assignedRole: UserRole = isFirstUser
      ? 'ADMIN'
      : VALID_ROLES.includes(role)
        ? role
        : 'TECHNICIAN';

    const passwordHash = await bcrypt.hash(String(password), 10);
    const rate = hourly_cost !== undefined ? Number(hourly_cost) : 0;

    const insertRes = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, hourly_cost)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, hourly_cost, is_active, created_at`,
      [String(full_name).trim(), String(email).trim().toLowerCase(), passwordHash, assignedRole, rate]
    );

    res.status(201).json(insertRes.rows[0]);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505') {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }
    next(err);
  }
});

// Profil connecté
authRouter.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, role, hourly_cost, is_active, created_at
       FROM users WHERE id = $1`,
      [req.user!.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Liste des utilisateurs (ADMIN et PLANNER)
authRouter.get(
  '/users',
  requireAuth,
  requireRole('ADMIN', 'PLANNER'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await pool.query(
        `SELECT id, full_name, email, role, hourly_cost, is_active, created_at
         FROM users ORDER BY full_name ASC`
      );
      res.json(result.rows);
    } catch (err) {
      next(err);
    }
  }
);
export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role?: UserRole;
  hourly_cost?: number;
}