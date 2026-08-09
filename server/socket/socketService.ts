import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import config from '../config';
import UserModel from '../models/User';
import ConversationModel from '../models/Conversation';
import MessageModel from '../models/Message';
import SessionModel from '../models/Session';
import TypingIndicatorModel from '../models/TypingIndicator';
import { verifyToken } from '../middleware/auth';

interface AuthenticatedSocket extends Socket {
  userId?: number;
  user?: any;
}

interface UserConnection {
  userId: number;
  socketId: string;
  conversationIds: Set<number>;
}

class SocketService {
  private io: Server;
  private userConnections: Map<number, Set<string>> = new Map();
  private socketToUser: Map<string, number> = new Map();
  private userConversations: Map<string, Set<number>> = new Map();

  constructor(httpServer: HttpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: config.socket.corsOrigin,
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

  private setupMiddleware(): void {
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        
        if (!token) {
          return next(new Error('Authentication required'));
        }

        const verified = await verifyToken(token as string);
        if (!verified) {
          return next(new Error('Invalid token'));
        }

        const user = await UserModel.findById(verified.userId);
        if (!user) {
          return next(new Error('User not found'));
        }

        socket.userId = user.id;
        socket.user = user;
        next();
      } catch (error) {
        next(new Error('Invalid token'));
      }
    });
  }

  private setupEventHandlers(): void {
    this.io.on('connection', async (socket: AuthenticatedSocket) => {
      const userId = socket.userId!;
      const socketId = socket.id;

      console.log(`User connected: ${userId} (${socketId})`);

      // Track connection
      this.addUserConnection(userId, socketId);
      await SessionModel.create(userId, socketId);
      await UserModel.setOnlineStatus(userId, 'online');

      // Notify others user is online
      this.broadcastUserStatus(userId, 'online');

      // Join user's personal room for notifications
      socket.join(`user:${userId}`);

      // Handle joining conversation
      socket.on('join_conversation', async (data: { conversationId: number }) => {
        await this.handleJoinConversation(socket, data.conversationId);
      });

      // Handle leaving conversation
      socket.on('leave_conversation', async (data: { conversationId: number }) => {
        await this.handleLeaveConversation(socket, data.conversationId);
      });

      // Handle sending message
      socket.on('send_message', async (data: {
        conversationId: number;
        content: string;
        messageType?: 'text' | 'image' | 'video' | 'audio' | 'file';
        mediaUrl?: string;
        mediaThumbnail?: string;
        mediaSize?: number;
        mediaDuration?: number;
        replyToMessageId?: number;
        tempId?: string;
      }) => {
        await this.handleSendMessage(socket, data);
      });

      // Handle typing indicator
      socket.on('typing_start', async (data: { conversationId: number }) => {
        await this.handleTypingStart(socket, data.conversationId);
      });

      socket.on('typing_stop', async (data: { conversationId: number }) => {
        await this.handleTypingStop(socket, data.conversationId);
      });

      // Handle message seen
      socket.on('mark_seen', async (data: { conversationId: number; messageId?: number }) => {
        await this.handleMarkSeen(socket, data.conversationId, data.messageId);
      });

      // Handle message delivered
      socket.on('mark_delivered', async (data: { messageId: number }) => {
        await this.handleMarkDelivered(socket, data.messageId);
      });

      // Handle message edit
      socket.on('edit_message', async (data: { messageId: number; content: string }) => {
        await this.handleEditMessage(socket, data.messageId, data.content);
      });

      // Handle message delete
      socket.on('delete_message', async (data: { messageId: number }) => {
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
        await SessionModel.create(userId, socketId);
        await UserModel.setOnlineStatus(userId, 'online');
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

  private addUserConnection(userId: number, socketId: string): void {
    if (!this.userConnections.has(userId)) {
      this.userConnections.set(userId, new Set());
    }
    this.userConnections.get(userId)!.add(socketId);
    this.socketToUser.set(socketId, userId);
    this.userConversations.set(socketId, new Set());
  }

  private removeUserConnection(userId: number, socketId: string): void {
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

  private async handleJoinConversation(socket: AuthenticatedSocket, conversationId: number): Promise<void> {
    const userId = socket.userId!;
    
    // Verify user is member of conversation
    const isMember = await ConversationModel.isMember(conversationId, userId);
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
    const undeliveredIds = await MessageModel.getUndeliveredMessages(userId, conversationId);
    for (const msgId of undeliveredIds) {
      await MessageModel.markAsDelivered(msgId, userId);
      this.io.to(`conversation:${conversationId}`).emit('message_delivered', {
        messageId: msgId,
        userId,
      });
    }

    socket.emit('joined_conversation', { conversationId });
  }

  private async handleLeaveConversation(socket: AuthenticatedSocket, conversationId: number): Promise<void> {
    socket.leave(`conversation:${conversationId}`);
    const userConvs = this.userConversations.get(socket.id);
    if (userConvs) {
      userConvs.delete(conversationId);
    }
  }

  private async handleSendMessage(socket: AuthenticatedSocket, data: any): Promise<void> {
    const userId = socket.userId!;
    const { conversationId, content, messageType = 'text', mediaUrl, mediaThumbnail, mediaSize, mediaDuration, replyToMessageId, tempId } = data;

    try {
      // Verify membership
      const isMember = await ConversationModel.isMember(conversationId, userId);
      if (!isMember) {
        socket.emit('message_error', { tempId, message: 'Not a member of this conversation' });
        return;
      }

      // Create message in database
      const message = await MessageModel.create({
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
      const members = await ConversationModel.getMembers(conversationId);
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
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('message_error', { tempId, message: 'Failed to send message' });
    }
  }

  private async handleTypingStart(socket: AuthenticatedSocket, conversationId: number): Promise<void> {
    const userId = socket.userId!;
    
    const isMember = await ConversationModel.isMember(conversationId, userId);
    if (!isMember) return;

    await TypingIndicatorModel.setTyping(conversationId, userId, true);
    
    socket.to(`conversation:${conversationId}`).emit('user_typing', {
      conversationId,
      userId,
      username: socket.user?.username,
      isTyping: true,
    });
  }

  private async handleTypingStop(socket: AuthenticatedSocket, conversationId: number): Promise<void> {
    const userId = socket.userId!;
    
    await TypingIndicatorModel.setTyping(conversationId, userId, false);
    
    socket.to(`conversation:${conversationId}`).emit('user_typing', {
      conversationId,
      userId,
      isTyping: false,
    });
  }

  private async handleMarkSeen(socket: AuthenticatedSocket, conversationId: number, messageId?: number): Promise<void> {
    const userId = socket.userId!;
    
    const isMember = await ConversationModel.isMember(conversationId, userId);
    if (!isMember) return;

    if (messageId) {
      await MessageModel.markAsSeen(messageId, userId);
      this.io.to(`conversation:${conversationId}`).emit('message_seen', {
        messageId,
        userId,
      });
    } else {
      await MessageModel.markConversationAsSeen(conversationId, userId);
      this.io.to(`conversation:${conversationId}`).emit('conversation_seen', {
        conversationId,
        userId,
      });
    }
  }

  private async handleMarkDelivered(socket: AuthenticatedSocket, messageId: number): Promise<void> {
    const userId = socket.userId!;
    await MessageModel.markAsDelivered(messageId, userId);
    
    // Get conversation ID for broadcasting
    const message = await MessageModel.findById(messageId);
    if (message) {
      this.io.to(`conversation:${message.conversation_id}`).emit('message_delivered', {
        messageId,
        userId,
      });
    }
  }

  private async handleEditMessage(socket: AuthenticatedSocket, messageId: number, content: string): Promise<void> {
    const userId = socket.userId!;
    const message = await MessageModel.updateMessage(messageId, userId, content);
    
    if (message) {
      this.io.to(`conversation:${message.conversation_id}`).emit('message_edited', {
        message,
      });
    } else {
      socket.emit('error', { message: 'Failed to edit message' });
    }
  }

  private async handleDeleteMessage(socket: AuthenticatedSocket, messageId: number): Promise<void> {
    const userId = socket.userId!;
    const message = await MessageModel.findById(messageId);
    
    if (!message || message.sender_id !== userId) {
      socket.emit('error', { message: 'Cannot delete this message' });
      return;
    }

    const deleted = await MessageModel.deleteMessage(messageId, userId);
    if (deleted) {
      this.io.to(`conversation:${message.conversation_id}`).emit('message_deleted', {
        messageId,
        conversationId: message.conversation_id,
      });
    }
  }

  private async handleDisconnect(socket: AuthenticatedSocket): Promise<void> {
    const userId = socket.userId!;
    const socketId = socket.id;

    this.removeUserConnection(userId, socketId);
    await SessionModel.deactivate(socketId);

    // Check if user has no more active connections
    const remainingConnections = this.userConnections.get(userId);
    if (!remainingConnections || remainingConnections.size === 0) {
      await UserModel.setOnlineStatus(userId, 'offline');
      this.broadcastUserStatus(userId, 'offline');
    }
  }

  private broadcastUserStatus(userId: number, status: 'online' | 'offline'): void {
    this.io.emit('user_status_changed', { userId, status });
  }

  private startCleanupInterval(): void {
    // Clean up old typing indicators every 30 seconds
    setInterval(async () => {
      await TypingIndicatorModel.clearOldTypingIndicators();
    }, 30000);

    // Clean up old sessions daily
    setInterval(async () => {
      await SessionModel.cleanupOldSessions(30);
    }, 24 * 60 * 60 * 1000);
  }

  public getIO(): Server {
    return this.io;
  }

  public isUserOnline(userId: number): boolean {
    return this.userConnections.has(userId);
  }

  public getUserSocketIds(userId: number): string[] {
    return Array.from(this.userConnections.get(userId) || []);
  }

  public async sendToUser(userId: number, event: string, data: any): Promise<void> {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  public async sendToConversation(conversationId: number, event: string, data: any): Promise<void> {
    this.io.to(`conversation:${conversationId}`).emit(event, data);
  }
}

export default SocketService;