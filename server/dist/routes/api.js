"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const conversationController_1 = __importDefault(require("../controllers/conversationController"));
const messageController_1 = __importDefault(require("../controllers/messageController"));
const userController_1 = __importDefault(require("../controllers/userController"));
const router = (0, express_1.Router)();
// Public routes (for user sync)
router.post('/users/sync', userController_1.default.syncUser);
// Protected routes
router.use(auth_1.authenticateToken);
// User routes
router.get('/users/me', userController_1.default.getProfile);
router.put('/users/me', userController_1.default.updateProfile);
router.get('/users/:id', userController_1.default.getUser);
router.get('/users/username/:username', userController_1.default.getUserByUsername);
// Conversation routes
router.get('/conversations', conversationController_1.default.getConversations);
router.get('/conversations/unread-count', conversationController_1.default.getUnreadCount);
router.get('/conversations/:id', conversationController_1.default.getConversation);
router.post('/conversations', conversationController_1.default.createConversation);
router.put('/conversations/:id', conversationController_1.default.updateConversation);
router.post('/conversations/:id/members', conversationController_1.default.addMember);
router.delete('/conversations/:id/members/:memberId', conversationController_1.default.removeMember);
router.post('/conversations/:id/leave', conversationController_1.default.leaveConversation);
router.get('/users/search', conversationController_1.default.searchUsers);
// Message routes
router.get('/conversations/:conversationId/messages', messageController_1.default.getMessages);
router.get('/messages/:id', messageController_1.default.getMessage);
router.post('/messages', messageController_1.default.sendMessage);
router.put('/messages/:id', messageController_1.default.editMessage);
router.delete('/messages/:id', messageController_1.default.deleteMessage);
router.post('/conversations/:conversationId/seen', messageController_1.default.markAsSeen);
router.get('/messages/:id/status', messageController_1.default.getMessageStatus);
exports.default = router;
//# sourceMappingURL=api.js.map