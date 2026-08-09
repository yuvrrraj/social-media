"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversationController = void 0;
const Conversation_1 = __importDefault(require("../models/Conversation"));
const User_1 = __importDefault(require("../models/User"));
exports.ConversationController = {
    async getConversations(req, res) {
        try {
            const userId = req.userId;
            const limit = parseInt(req.query.limit) || 50;
            const offset = parseInt(req.query.offset) || 0;
            const conversations = await Conversation_1.default.getUserConversations(userId, limit, offset);
            res.json({ conversations });
        }
        catch (error) {
            console.error('Get conversations error:', error);
            res.status(500).json({ error: 'Failed to get conversations' });
        }
    },
    async getConversation(req, res) {
        try {
            const userId = req.userId;
            const conversationId = parseInt(req.params.id);
            const conversation = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            if (!conversation) {
                res.status(404).json({ error: 'Conversation not found' });
                return;
            }
            res.json({ conversation });
        }
        catch (error) {
            console.error('Get conversation error:', error);
            res.status(500).json({ error: 'Failed to get conversation' });
        }
    },
    async createConversation(req, res) {
        try {
            const userId = req.userId;
            const { participantId, participantIds, conversationType = 'private', title, avatarUrl } = req.body;
            if (conversationType === 'private') {
                if (!participantId) {
                    res.status(400).json({ error: 'Participant ID required for private conversation' });
                    return;
                }
                const existing = await Conversation_1.default.findPrivateConversation(userId, participantId);
                if (existing) {
                    res.json({ conversation: existing });
                    return;
                }
                const conversation = await Conversation_1.default.create({
                    conversation_type: 'private',
                    created_by: userId,
                    member_ids: [userId, participantId],
                });
                res.status(201).json({ conversation });
            }
            else {
                if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
                    res.status(400).json({ error: 'Participant IDs required for group conversation' });
                    return;
                }
                if (!title) {
                    res.status(400).json({ error: 'Title required for group conversation' });
                    return;
                }
                const allMemberIds = [...new Set([userId, ...participantIds])];
                const conversation = await Conversation_1.default.create({
                    conversation_type: 'group',
                    title,
                    avatar_url: avatarUrl,
                    created_by: userId,
                    member_ids: allMemberIds,
                });
                res.status(201).json({ conversation });
            }
        }
        catch (error) {
            console.error('Create conversation error:', error);
            res.status(500).json({ error: 'Failed to create conversation' });
        }
    },
    async updateConversation(req, res) {
        try {
            const userId = req.userId;
            const conversationId = parseInt(req.params.id);
            const { title, avatarUrl } = req.body;
            const conversation = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            if (!conversation) {
                res.status(404).json({ error: 'Conversation not found' });
                return;
            }
            // Check if user is admin/owner
            const member = conversation.members.find((m) => m.user_id === userId);
            if (!member || (member.role !== 'admin' && member.role !== 'owner')) {
                res.status(403).json({ error: 'Not authorized to update conversation' });
                return;
            }
            await Conversation_1.default.updateConversation(conversationId, { title, avatar_url: avatarUrl });
            const updated = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            res.json({ conversation: updated });
        }
        catch (error) {
            console.error('Update conversation error:', error);
            res.status(500).json({ error: 'Failed to update conversation' });
        }
    },
    async addMember(req, res) {
        try {
            const userId = req.userId;
            const conversationId = parseInt(req.params.id);
            const { memberId, role = 'member' } = req.body;
            const conversation = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            if (!conversation) {
                res.status(404).json({ error: 'Conversation not found' });
                return;
            }
            // Check if user is admin/owner
            const member = conversation.members.find((m) => m.user_id === userId);
            if (!member || (member.role !== 'admin' && member.role !== 'owner')) {
                res.status(403).json({ error: 'Not authorized to add members' });
                return;
            }
            if (conversation.conversation_type === 'private') {
                res.status(400).json({ error: 'Cannot add members to private conversation' });
                return;
            }
            await Conversation_1.default.addMember(conversationId, memberId, role);
            const updated = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            res.json({ conversation: updated });
        }
        catch (error) {
            console.error('Add member error:', error);
            res.status(500).json({ error: 'Failed to add member' });
        }
    },
    async removeMember(req, res) {
        try {
            const userId = req.userId;
            const conversationId = parseInt(req.params.id);
            const { memberId } = req.body;
            const conversation = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            if (!conversation) {
                res.status(404).json({ error: 'Conversation not found' });
                return;
            }
            // Check if user is admin/owner or removing themselves
            const member = conversation.members.find((m) => m.user_id === userId);
            const targetMember = conversation.members.find((m) => m.user_id === memberId);
            if (!targetMember) {
                res.status(404).json({ error: 'Member not found' });
                return;
            }
            if (memberId !== userId && (!member || (member.role !== 'admin' && member.role !== 'owner'))) {
                res.status(403).json({ error: 'Not authorized to remove this member' });
                return;
            }
            if (targetMember.role === 'owner' && memberId !== userId) {
                res.status(403).json({ error: 'Cannot remove owner' });
                return;
            }
            await Conversation_1.default.removeMember(conversationId, memberId);
            const updated = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            res.json({ conversation: updated });
        }
        catch (error) {
            console.error('Remove member error:', error);
            res.status(500).json({ error: 'Failed to remove member' });
        }
    },
    async leaveConversation(req, res) {
        try {
            const userId = req.userId;
            const conversationId = parseInt(req.params.id);
            const conversation = await Conversation_1.default.getConversationWithMembers(conversationId, userId);
            if (!conversation) {
                res.status(404).json({ error: 'Conversation not found' });
                return;
            }
            const member = conversation.members.find((m) => m.user_id === userId);
            if (!member) {
                res.status(404).json({ error: 'Not a member of this conversation' });
                return;
            }
            if (member.role === 'owner' && conversation.members.length > 1) {
                res.status(400).json({ error: 'Owner must transfer ownership before leaving' });
                return;
            }
            await Conversation_1.default.removeMember(conversationId, userId);
            res.json({ success: true });
        }
        catch (error) {
            console.error('Leave conversation error:', error);
            res.status(500).json({ error: 'Failed to leave conversation' });
        }
    },
    async getUnreadCount(req, res) {
        try {
            const userId = req.userId;
            const count = await Conversation_1.default.getUnreadCount(userId);
            res.json({ unreadCount: count });
        }
        catch (error) {
            console.error('Get unread count error:', error);
            res.status(500).json({ error: 'Failed to get unread count' });
        }
    },
    async searchUsers(req, res) {
        try {
            const userId = req.userId;
            const { q } = req.query;
            if (!q || q.length < 2) {
                res.json({ users: [] });
                return;
            }
            const users = await User_1.default.searchUsers(q, userId, 20);
            res.json({ users });
        }
        catch (error) {
            console.error('Search users error:', error);
            res.status(500).json({ error: 'Failed to search users' });
        }
    },
};
exports.default = exports.ConversationController;
//# sourceMappingURL=conversationController.js.map