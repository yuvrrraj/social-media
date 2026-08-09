"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionModel = void 0;
const database_1 = require("../config/database");
exports.SessionModel = {
    async create(userId, socketId, deviceInfo, ipAddress, userAgent) {
        // Deactivate any existing active sessions for this socket
        await (0, database_1.execute)('UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE socket_id = ?', [socketId]);
        const result = await (0, database_1.execute)(`INSERT INTO user_sessions (user_id, socket_id, device_info, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`, [userId, socketId, deviceInfo ? JSON.stringify(deviceInfo) : null, ipAddress || null, userAgent || null]);
        return this.findById(result.insertId);
    },
    async findById(id) {
        return (0, database_1.queryOne)('SELECT * FROM user_sessions WHERE id = ?', [id]);
    },
    async findBySocketId(socketId) {
        return (0, database_1.queryOne)('SELECT * FROM user_sessions WHERE socket_id = ? AND is_active = TRUE', [socketId]);
    },
    async getActiveSessionsByUserId(userId) {
        return (0, database_1.query)('SELECT * FROM user_sessions WHERE user_id = ? AND is_active = TRUE', [userId]);
    },
    async deactivate(socketId) {
        await (0, database_1.execute)('UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE socket_id = ?', [socketId]);
    },
    async deactivateByUserId(userId) {
        await (0, database_1.execute)('UPDATE user_sessions SET is_active = FALSE, disconnected_at = CURRENT_TIMESTAMP WHERE user_id = ? AND is_active = TRUE', [userId]);
    },
    async cleanupOldSessions(daysOld = 30) {
        const result = await (0, database_1.execute)('DELETE FROM user_sessions WHERE disconnected_at < DATE_SUB(NOW(), INTERVAL ? DAY)', [daysOld]);
        return result.affectedRows;
    },
};
exports.default = exports.SessionModel;
//# sourceMappingURL=Session.js.map