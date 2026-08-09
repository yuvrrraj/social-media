import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
declare class SocketService {
    private io;
    private userConnections;
    private socketToUser;
    private userConversations;
    constructor(httpServer: HttpServer);
    private setupMiddleware;
    private setupEventHandlers;
    private addUserConnection;
    private removeUserConnection;
    private handleJoinConversation;
    private handleLeaveConversation;
    private handleSendMessage;
    private handleTypingStart;
    private handleTypingStop;
    private handleMarkSeen;
    private handleMarkDelivered;
    private handleEditMessage;
    private handleDeleteMessage;
    private handleDisconnect;
    private broadcastUserStatus;
    private startCleanupInterval;
    getIO(): Server;
    isUserOnline(userId: number): boolean;
    getUserSocketIds(userId: number): string[];
    sendToUser(userId: number, event: string, data: any): Promise<void>;
    sendToConversation(conversationId: number, event: string, data: any): Promise<void>;
}
export default SocketService;
//# sourceMappingURL=socketService.d.ts.map