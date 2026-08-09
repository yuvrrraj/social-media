import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
export declare const UserController: {
    getProfile(req: AuthRequest, res: Response): Promise<void>;
    updateProfile(req: AuthRequest, res: Response): Promise<void>;
    getUser(req: AuthRequest, res: Response): Promise<void>;
    getUserByUsername(req: AuthRequest, res: Response): Promise<void>;
    syncUser(req: AuthRequest, res: Response): Promise<void>;
    sanitizeUser(user: any): any;
};
export default UserController;
//# sourceMappingURL=userController.d.ts.map