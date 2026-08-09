export interface UserSession {
    id: number;
    user_id: number;
    socket_id: string;
    device_info?: any;
    ip_address?: string;
    user_agent?: string;
    connected_at: Date;
    disconnected_at: Date | null;
    is_active: boolean;
}
export declare const SessionModel: {
    create(userId: number, socketId: string, deviceInfo?: any, ipAddress?: string, userAgent?: string): Promise<UserSession>;
    findById(id: number): Promise<UserSession | null>;
    findBySocketId(socketId: string): Promise<UserSession | null>;
    getActiveSessionsByUserId(userId: number): Promise<UserSession[]>;
    deactivate(socketId: string): Promise<void>;
    deactivateByUserId(userId: number): Promise<void>;
    cleanupOldSessions(daysOld?: number): Promise<number>;
};
export default SessionModel;
//# sourceMappingURL=Session.d.ts.map