"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserModel = void 0;
const database_1 = require("../config/database");
exports.UserModel = {
    async create(data) {
        const result = await (0, database_1.execute)(`INSERT INTO users (firebase_uid, username, email, display_name, avatar_url, bio)
       VALUES (?, ?, ?, ?, ?, ?)`, [data.firebase_uid, data.username, data.email, data.display_name || null, data.avatar_url || null, data.bio || null]);
        return this.findById(result.insertId);
    },
    async findById(id) {
        return (0, database_1.queryOne)('SELECT * FROM users WHERE id = ?', [id]);
    },
    async findByFirebaseUid(firebaseUid) {
        return (0, database_1.queryOne)('SELECT * FROM users WHERE firebase_uid = ?', [firebaseUid]);
    },
    async findByUsername(username) {
        return (0, database_1.queryOne)('SELECT * FROM users WHERE username = ?', [username]);
    },
    async findByEmail(email) {
        return (0, database_1.queryOne)('SELECT * FROM users WHERE email = ?', [email]);
    },
    async update(id, data) {
        const fields = [];
        const values = [];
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
        if (fields.length === 0)
            return this.findById(id);
        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(id);
        await (0, database_1.execute)(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
        return this.findById(id);
    },
    async setOnlineStatus(userId, status) {
        const lastSeen = status === 'offline' ? new Date() : null;
        await (0, database_1.execute)('UPDATE users SET online_status = ?, last_seen = COALESCE(?, last_seen), updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, lastSeen, userId]);
    },
    async searchUsers(searchTerm, excludeUserId, limit = 20) {
        return (0, database_1.query)(`SELECT id, firebase_uid, username, display_name, avatar_url, online_status, last_seen
       FROM users
       WHERE (username LIKE ? OR display_name LIKE ?) AND id != ?
       ORDER BY online_status DESC, username ASC
       LIMIT ?`, [`%${searchTerm}%`, `%${searchTerm}%`, excludeUserId, limit]);
    },
    async getOnlineUsers(userIds) {
        if (userIds.length === 0)
            return [];
        const placeholders = userIds.map(() => '?').join(',');
        return (0, database_1.query)(`SELECT id, firebase_uid, username, display_name, avatar_url, online_status, last_seen
       FROM users
       WHERE id IN (${placeholders}) AND online_status = 'online'`, userIds);
    },
};
exports.default = exports.UserModel;
//# sourceMappingURL=User.js.map