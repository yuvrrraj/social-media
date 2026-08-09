import { Request, Response, NextFunction } from 'express';
export interface AuthRequest extends Request {
    user?: any;
    userId?: number;
}
export declare function verifyFirebaseIdToken(idToken: string): Promise<{
    uid: string;
    email?: string;
} | null>;
export declare function verifyToken(token: string): Promise<{
    userId: number;
    firebaseUid: string;
} | null>;
export declare const authenticateToken: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const optionalAuth: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const generateToken: (userId: number, firebaseUid: string) => string;
declare const _default: {
    authenticateToken: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    optionalAuth: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
    generateToken: (userId: number, firebaseUid: string) => string;
    verifyToken: typeof verifyToken;
};
export default _default;
//# sourceMappingURL=auth.d.ts.map