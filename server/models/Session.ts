import { query, queryOne, execute } from '../config/database';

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

export const SessionModel = {
  async create(userId: number, socketId: string, deviceInfo?: any, ipAddress?: string, userAgent?: string): Promise<UserSession> {
    // Deactivate any existing active sessions for this socket
    await execute(
      'UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE socket_id = ?',
      [socketId]
    );
    
    const result = await execute(
      `INSERT INTO user_sessions (user_id, socket_id, device_info, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, socketId, deviceInfo ? JSON.stringify(deviceInfo) : null, ipAddress || null, userAgent || null]
    );
    
    return this.findById(result.insertId) as Promise<UserSession>;
  },

  async findById(id: number): Promise<UserSession | null> {
    return queryOne('SELECT * FROM user_sessions WHERE id = ?', [id]);
  },

  async findBySocketId(socketId: string): Promise<UserSession | null> {
    return queryOne('SELECT * FROM user_sessions WHERE socket_id = ? AND is_active = TRUE', [socketId]);
  },

  async getActiveSessionsByUserId(userId: number): Promise<UserSession[]> {
    return query(
      'SELECT * FROM user_sessions WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );
  },

  async deactivate(socketId: string): Promise<void> {
    await execute(
      'UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE socket_id = ?',
      [socketId]
    );
  },

  async deactivateByUserId(userId: number): Promise<void> {
    await execute(
      'UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE user_id = ? AND is_active = TRUE',
      [userId]
    );
  },

  async cleanupOldSessions(daysOld: number = 30): Promise<number> {
    const result = await execute(
      'DELETE FROM user_sessions WHERE disconnected_at < DATE_SUB(NOW(), INTERVAL ? DAY)',
      [daysOld]
    );
    return (result as any).affectedRows;
  },
};

export default SessionModel;