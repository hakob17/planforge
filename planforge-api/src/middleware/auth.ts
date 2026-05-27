import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    externalAuthId: string;
    email: string;
  };
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    let externalId = 'dev-user-123';
    let email = 'dev-user@example.com';

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      if (token && token !== 'undefined' && token !== 'null' && token !== '') {
        externalId = token;
        email = `${token.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;
      }
    }

    // Find or create the user in the database
    let user = await prisma.user.findUnique({
      where: { externalAuthId: externalId }
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          externalAuthId: externalId,
          email: email
        }
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}
