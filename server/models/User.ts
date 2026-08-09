import { query, queryOne, execute, transaction } from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface User {
  id: number;
  firebase_uid: string;
  username: string;
  email: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  online_status: 'online' | 'offline' | 'away';
  last_seen: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserData {
  firebase_uid: string;
  username: string;
  email: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
}

export interface UpdateUserData {
  username?: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  online_status?: 'online' | 'offline' | 'away';
  last_seen?: Date;
}

export const UserModel = {
  async create(data: CreateUserData): Promise<User> {
    const result = await execute(
      `INSERT INTO users (firebase_uid, username, email, display_name, avatar_url, bio)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.firebase_uid, data.username, data.email, data.display_name || null, data.avatar_url || null, data.bio || null]
    );
    return this.findById(result.insertId) as Promise<User>;
  },

  async findById(id: number): Promise<User | null> {
    return queryOne('SELECT * FROM users WHERE id = ?', [id]);
  },

  async findByFirebaseUid(firebaseUid: string): Promise<User | null> {
    return queryOne('SELECT * FROM users WHERE firebase_uid = ?', [firebaseUid]);
  },

  async findByUsername(username: string): Promise<User | null> {
    return queryOne('SELECT * FROM users WHERE username = ?', [username]);
  },

  async findByEmail(email: string): Promise<User | null> {
    return queryOne('SELECT * FROM users WHERE email = ?', [email]);
  },

  async update(id: number, data: UpdateUserData): Promise<User | null> {
    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.username !== undefined) {
      fields.push('username = ?');
      values.push(data.username);
    }
    if (data.display_name !== undefined) {
      fields.push('display_name = ?');
      values.push(data.display_name);
    }
    if (data.avatar_url !== undefined) {
      fields.push('avatar_url = ?');
      values.push(data.avatar_url);
    }
    if (data.bio !== undefined) {
      fields.push('bio = ?');
      values.push(data.bio);
    }
    if (data.online_status !== undefined) {
      fields.push('online_status = ?');
      values.push(data.online_status);
    }
    if (data.last_seen !== undefined) {
      fields.push('last_seen = ?');
      values.push(data.last_seen);
    }
    
    if (fields.length === 0) return this.findById(id);
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    await execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.findById(id);
  },

  async setOnlineStatus(userId: number, status: 'online' | 'offline' | 'away'): Promise<void> {
    const lastSeen = status === 'offline' ? new Date() : null;
    await execute(
      'UPDATE users SET online_status = ?, last_seen = COALESCE(?, last_seen), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, lastSeen, userId]
    );
  },

  async searchUsers(searchTerm: string, excludeUserId: number, limit: number = 20): Promise<User[]> {
    return query(
      `SELECT id, firebase_uid, username, display_name, avatar_url, online_status, last_seen
       FROM users
       WHERE (username LIKE ? OR display_name LIKE ?) AND id != ?
       ORDER BY online_status DESC, username ASC
       LIMIT ?`,
      [`%${searchTerm}%`, `%${searchTerm}%`, excludeUserId, limit]
    );
  },

  async getOnlineUsers(userIds: number[]): Promise<User[]> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(',');
    return query(
      `SELECT id, firebase_uid, username, display_name, avatar_url, online_status, last_seen
       FROM users
       WHERE id IN (${placeholders}) AND online_status = 'online'`,
      userIds
    );
  },
};

export default UserModel;