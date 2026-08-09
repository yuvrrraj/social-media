"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const socket_io_1 = require("socket.io");
const config_1 = __importDefault(require("../config"));
const User_1 = __importDefault(require("../models/User"));
const Conversation_1 = __importDefault(require("../models/Conversation"));
const Message_1 = __importDefault(require("../models/Message"));
const Session_1 = __importDefault(require("../models/Session"));
const TypingIndicator_1 = __importDefault(require("../models/TypingIndicator"));
const auth_1 = require("../middleware/auth");
class SocketService {
    io;
    userConnections = new Map();
    socketToUser = new Map();
    userConversations = new Map();
    constructor(httpServer) {
        this.io = new socket_io_1.Server(httpServer, {
            cors: {
                origin: config_1.default.socket.corsOrigin,
                methods: ['GET', 'POST'],
                credentials: true,
            },
            pingTimeout: 60000,
            pingInterval: 25000,
        });
        this.setupMiddleware();
        this.setupEventHandlers();
        this.startCleanupInterval();
    }
    setupMiddleware() {
        this.io.use(async (socket, next) => {
            try {
                const token = socket.handshake.auth.token || socket.handshake.query.token;
                if (!token) {
                    return next(new Error('Authentication required'));
                }
                const verified = await (0, auth_1.verifyToken)(token);
                if (!verified) {
                    return next(new Error('Invalid token'));
                }
                const user = await User_1.default.findById(verified.userId);
                if (!user) {
                    return next(new Error('User not found'));
                }
                socket.userId = user.id;
                socket.user = user;
                next();
            }
            catch (error) {
                next(new Error('Invalid token'));
            }
        });
    }
    setupEventHandlers() {
        this.io.on('connection', async (socket) => {
            const userId = socket.userId;
            const socketId = socket.id;
            console.log(`User connected: ${userId} (${socketId})`);
            // Track connection
            this.addUserConnection(userId, socketId);
            await Session_1.default.create(userId, socketId);
            await User_1.default.setOnlineStatus(userId, 'online');
            // Notify others user is online
            this.broadcastUserStatus(userId, 'online');
            // Join user's personal room for notifications
            socket.join(`user:${userId}`);
            // Handle joining conversation
            socket.on('join_conversation', async (data) => {
                await this.handleJoinConversation(socket, data.conversationId);
            });
            // Handle leaving conversation
            socket.on('leave_conversation', async (data) => {
                await this.handleLeaveConversation(socket, data.conversationId);
            });
            // Handle sending message
            socket.on('send_message', async (data) => {
                await this.handleSendMessage(socket, data);
            });
            // Handle typing indicator
            socket.on('typing_start', async (data) => {
                await this.handleTypingStart(socket, data.conversationId);
            });
            socket.on('typing_stop', async (data) => {
                await this.handleTypingStop(socket, data.conversationId);
            });
            // Handle message seen
            socket.on('mark_seen', async (data) => {
                await this.handleMarkSeen(socket, data.conversationId, data.messageId);
            });
            // Handle message delivered
            socket.on('mark_delivered', async (data) => {
                await this.handleMarkDelivered(socket, data.messageId);
            });
            // Handle message edit
            socket.on('edit_message', async (data) => {
                await this.handleEditMessage(socket, data.messageId, data.content);
            });
            // Handle message delete
            socket.on('delete_message', async (data) => {
                await this.handleDeleteMessage(socket, data.messageId);
            });
            // Handle disconnect
            socket.on('disconnect', async (reason) => {
                console.log(`User disconnected: ${userId} (${socketId}) - ${reason}`);
                await this.handleDisconnect(socket);
            });
            // Handle reconnection
            socket.on('reconnect', async () => {
                console.log(`User reconnected: ${userId} (${socketId})`);
                this.addUserConnection(userId, socketId);
                await Session_1.default.create(userId, socketId);
                await User_1.default.setOnlineStatus(userId, 'online');
                this.broadcastUserStatus(userId, 'online');
                // Rejoin conversations
                const conversations = this.userConversations.get(socketId);
                if (conversations) {
                    for (const convId of conversations) {
                        socket.join(`conversation:${convId}`);
                    }
                }
            });
        });
    }
    addUserConnection(userId, socketId) {
        if (!this.userConnections.has(userId)) {
            this.userConnections.set(userId, new Set());
        }
        this.userConnections.get(userId).add(socketId);
        this.socketToUser.set(socketId, userId);
        this.userConversations.set(socketId, new Set());
    }
    removeUserConnection(userId, socketId) {
        const userSockets = this.userConnections.get(userId);
        if (userSockets) {
            userSockets.delete(socketId);
            if (userSockets.size === 0) {
                this.userConnections.delete(userId);
            }
        }
        this.socketToUser.delete(socketId);
        this.userConversations.delete(socketId);
    }
    async handleJoinConversation(socket, conversationId) {
        const userId = socket.userId;
        // Verify user is member of conversation
        const isMember = await Conversation_1.default.isMember(conversationId, userId);
        if (!isMember) {
            socket.emit('error', { message: 'Not a member of this conversation' });
            return;
        }
        socket.join(`conversation:${conversationId}`);
        const userConvs = this.userConversations.get(socket.id);
        if (userConvs) {
            userConvs.add(conversationId);
        }
        // Notify others in conversation that user joined (for presence)
        socket.to(`conversation:${conversationId}`).emit('user_joined_conversation', {
            conversationId,
            userId,
            username: socket.user?.username,
        });
        // Mark messages as delivered for this user
        const undeliveredIds = await Message_1.default.getUndeliveredMessages(userId, conversationId);
        for (const msgId of undeliveredIds) {
            await Message_1.default.markAsDelivered(msgId, userId);
            this.io.to(`conversation:${conversationId}`).emit('message_delivered', {
                messageId: msgId,
                userId,
            });
        }
        socket.emit('joined_conversation', { conversationId });
    }
    async handleLeaveConversation(socket, conversationId) {
        socket.leave(`conversation:${conversationId}`);
        const userConvs = this.userConversations.get(socket.id);
        if (userConvs) {
            userConvs.delete(conversationId);
        }
    }
    async handleSendMessage(socket, data) {
        const userId = socket.userId;
        const { conversationId, content, messageType = 'text', mediaUrl, mediaThumbnail, mediaSize, mediaDuration, replyToMessageId, tempId } = data;
        try {
            // Verify membership
            const isMember = await Conversation_1.default.isMember(conversationId, userId);
            if (!isMember) {
                socket.emit('message_error', { tempId, message: 'Not a member of this conversation' });
                return;
            }
            // Create message in database
            const message = await Message_1.default.create({
                conversation_id: conversationId,
                sender_id: userId,
                message_type: messageType,
                content,
                media_url: mediaUrl,
                media_thumbnail: mediaThumbnail,
                media_size: mediaSize,
                media_duration: mediaDuration,
                reply_to_message_id: replyToMessageId,
            });
            // Emit to conversation room (including sender for confirmation)
            this.io.to(`conversation:${conversationId}`).emit('new_message', {
                message,
                tempId,
            });
            // Send push notification to offline members
            const members = await Conversation_1.default.getMembers(conversationId);
            for (const member of members) {
                if (member.user_id !== userId) {
                    const userSockets = this.userConnections.get(member.user_id);
                    if (!userSockets || userSockets.size === 0) {
                        // User is offline - could send push notification here
                        this.io.to(`user:${member.user_id}`).emit('notification', {
                            type: 'new_message',
                            conversationId,
                            message: {
                                id: message.id,
                                content: message.content,
                                sender_username: message.sender_username,
                            },
                        });
                    }
                }
            }
        }
        catch (error) {
            console.error('Error sending message:', error);
            socket.emit('message_error', { tempId, message: 'Failed to send message' });
        }
    }
    async handleTypingStart(socket, conversationId) {
        const userId = socket.userId;
        const isMember = await Conversation_1.default.isMember(conversationId, userId);
        if (!isMember)
            return;
        await TypingIndicator_1.default.setTyping(conversationId, userId, true);
        socket.to(`conversation:${conversationId}`).emit('user_typing', {
            conversationId,
            userId,
            username: socket.user?.username,
            isTyping: true,
        });
    }
    async handleTypingStop(socket, conversationId) {
        const userId = socket.userId;
        await TypingIndicator_1.default.setTyping(conversationId, userId, false);
        socket.to(`conversation:${conversationId}`).emit('user_typing', {
            conversationId,
            userId,
            isTyping: false,
        });
    }
    async handleMarkSeen(socket, conversationId, messageId) {
        const userId = socket.userId;
        const isMember = await Conversation_1.default.isMember(conversationId, userId);
        if (!isMember)
            return;
        if (messageId) {
            await Message_1.default.markAsSeen(messageId, userId);
            this.io.to(`conversation:${conversationId}`).emit('message_seen', {
                messageId,
                userId,
            });
        }
        else {
            await Message_1.default.markConversationAsSeen(conversationId, userId);
            this.io.to(`conversation:${conversationId}`).emit('conversation_seen', {
                conversationId,
                userId,
            });
        }
    }
    async handleMarkDelivered(socket, messageId) {
        const userId = socket.userId;
        await Message_1.default.markAsDelivered(messageId, userId);
        // Get conversation ID for broadcasting
        const message = await Message_1.default.findById(messageId);
        if (message) {
            this.io.to(`conversation:${message.conversation_id}`).emit('message_delivered', {
                messageId,
                userId,
            });
        }
    }
    async handleEditMessage(socket, messageId, content) {
        const userId = socket.userId;
        const message = await Message_1.default.updateMessage(messageId, userId, content);
        if (message) {
            this.io.to(`conversation:${message.conversation_id}`).emit('message_edited', {
                message,
            });
        }
        else {
            socket.emit('error', { message: 'Failed to edit message' });
        }
    }
    async handleDeleteMessage(socket, messageId) {
        const userId = socket.userId;
        const message = await Message_1.default.findById(messageId);
        if (!message || message.sender_id !== userId) {
            socket.emit('error', { message: 'Cannot delete this message' });
            return;
        }
        const deleted = await Message_1.default.deleteMessage(messageId, userId);
        if (deleted) {
            this.io.to(`conversation:${message.conversation_id}`).emit('message_deleted', {
                messageId,
                conversationId: message.conversation_id,
            });
        }
    }
    async handleDisconnect(socket) {
        const userId = socket.userId;
        const socketId = socket.id;
        this.removeUserConnection(userId, socketId);
        await Session_1.default.deactivate(socketId);
        // Check if user has no more active connections
        const remainingConnections = this.userConnections.get(userId);
        if (!remainingConnections || remainingConnections.size === 0) {
            await User_1.default.setOnlineStatus(userId, 'offline');
            this.broadcastUserStatus(userId, 'offline');
        }
    }
    broadcastUserStatus(userId, status) {
        this.io.emit('user_status_changed', { userId, status });
    }
    startCleanupInterval() {
        // Clean up old typing indicators every 30 seconds
        setInterval(async () => {
            await TypingIndicator_1.default.clearOldTypingIndicators();
        }, 30000);
        // Clean up old sessions daily
        setInterval(async () => {
            await Session_1.default.cleanupOldSessions(30);
        }, 24 * 60 * 60 * 1000);
    }
    getIO() {
        return this.io;
    }
    isUserOnline(userId) {
        return this.userConnections.has(userId);
    }
    getUserSocketIds(userId) {
        return Array.from(this.userConnections.get(userId) || []);
    }
    async sendToUser(userId, event, data) {
        this.io.to(`user:${userId}`).emit(event, data);
    }
    async sendToConversation(conversationId, event, data) {
        this.io.to(`conversation:${conversationId}`).emit(event, data);
    }
}
exports.default = SocketService;
//# sourceMappingURL=socketService.js.map