import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config';
import UserModel from '../models/User';

export interface AuthRequest extends Request {
  user?: any;
  userId?: number;
}

const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

export async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email?: string } | null> {
  try {
    if (!FIREBASE_API_KEY) {
      console.warn('FIREBASE_API_KEY not configured');
      return null;
    }
    
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Firebase token verification failed:', response.status, errorText);
      return null;
    }
    
    const data = await response.json() as { users?: Array<{ localId: string; email?: string }> };
    if (data.users && data.users.length > 0) {
      return { uid: data.users[0].localId, email: data.users[0].email };
    }
    return null;
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return null;
  }
}

export async function verifyToken(token: string): Promise<{ userId: number; firebaseUid: string } | null> {
  // Try Firebase ID token first
  const firebaseUser = await verifyFirebaseIdToken(token);
  if (firebaseUser) {
    const user = await UserModel.findByFirebaseUid(firebaseUser.uid);
    if (user) {
      return { userId: user.id, firebaseUid: firebaseUser.uid };
    }
  }

  // Fallback to custom JWT
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as { userId: number; firebaseUid: string };
    const user = await UserModel.findById(decoded.userId);
    if (user) {
      return { userId: user.id, firebaseUid: decoded.firebaseUid };
    }
  } catch {
    // Invalid JWT
  }

  return null;
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      res.status(401).json({ error: 'Access token required' });
      return;
    }

    const verified = await verifyToken(token);
    if (!verified) {
      res.status(403).json({ error: 'Invalid or expired token' });
      return;
    }

    const user = await UserModel.findById(verified.userId);
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    res.status(403).json({ error: 'Invalid or expired token' });
  }
};

export const optionalAuth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const verified = await verifyToken(token);
      if (verified) {
        const user = await UserModel.findById(verified.userId);
        if (user) {
          req.user = user;
          req.userId = user.id;
        }
      }
    }
    next();
  } catch {
    next();
  }
};

export const generateToken = (userId: number, firebaseUid: string): string => {
  return jwt.sign({ userId, firebaseUid }, config.jwt.secret, { expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'] });
};

export default { authenticateToken, optionalAuth, generateToken, verifyToken };