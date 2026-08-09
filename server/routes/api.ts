import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import ConversationController from '../controllers/conversationController';
import MessageController from '../controllers/messageController';
import UserController from '../controllers/userController';

const router = Router();

// Public routes (for user sync)
router.post('/users/sync', UserController.syncUser);

// Protected routes
router.use(authenticateToken);

// User routes
router.get('/users/me', UserController.getProfile);
router.put('/users/me', UserController.updateProfile);
router.get('/users/:id', UserController.getUser);
router.get('/users/username/:username', UserController.getUserByUsername);

// Conversation routes
router.get('/conversations', ConversationController.getConversations);
router.get('/conversations/unread-count', ConversationController.getUnreadCount);
router.get('/conversations/:id', ConversationController.getConversation);
router.post('/conversations', ConversationController.createConversation);
router.put('/conversations/:id', ConversationController.updateConversation);
router.post('/conversations/:id/members', ConversationController.addMember);
router.delete('/conversations/:id/members/:memberId', ConversationController.removeMember);
router.post('/conversations/:id/leave', ConversationController.leaveConversation);
router.get('/users/search', ConversationController.searchUsers);

// Message routes
router.get('/conversations/:conversationId/messages', MessageController.getMessages);
router.get('/messages/:id', MessageController.getMessage);
router.post('/messages', MessageController.sendMessage);
router.put('/messages/:id', MessageController.editMessage);
router.delete('/messages/:id', MessageController.deleteMessage);
router.post('/conversations/:conversationId/seen', MessageController.markAsSeen);
router.get('/messages/:id/status', MessageController.getMessageStatus);

export default router;