import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
export declare const ConversationController: {
    getConversations(req: AuthRequest, res: Response): Promise<void>;
    getConversation(req: AuthRequest, res: Response): Promise<void>;
    createConversation(req: AuthRequest, res: Response): Promise<void>;
    updateConversation(req: AuthRequest, res: Response): Promise<void>;
    addMember(req: AuthRequest, res: Response): Promise<void>;
    removeMember(req: AuthRequest, res: Response): Promise<void>;
    leaveConversation(req: AuthRequest, res: Response): Promise<void>;
    getUnreadCount(req: AuthRequest, res: Response): Promise<void>;
    searchUsers(req: AuthRequest, res: Response): Promise<void>;
};
export default ConversationController;
//# sourceMappingURL=conversationController.d.ts.map