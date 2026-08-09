import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
export declare const MessageController: {
    getMessages(req: AuthRequest, res: Response): Promise<void>;
    getMessage(req: AuthRequest, res: Response): Promise<void>;
    sendMessage(req: AuthRequest, res: Response): Promise<void>;
    editMessage(req: AuthRequest, res: Response): Promise<void>;
    deleteMessage(req: AuthRequest, res: Response): Promise<void>;
    markAsSeen(req: AuthRequest, res: Response): Promise<void>;
    getMessageStatus(req: AuthRequest, res: Response): Promise<void>;
};
export default MessageController;
//# sourceMappingURL=messageController.d.ts.map