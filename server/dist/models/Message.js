"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageModel = void 0;
const database_1 = require("../config/database");
exports.MessageModel = {
    async create(data) {
        return (0, database_1.transaction)(async (conn) => {
            const [result] = await conn.execute(`INSERT INTO messages (conversation_id, sender_id, message_type, content, media_url, media_thumbnail, media_size, media_duration, reply_to_message_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                data.conversation_id,
                data.sender_id,
                data.message_type,
                data.content,
                data.media_url || null,
                data.media_thumbnail || null,
                data.media_size || null,
                data.media_duration || null,
                data.reply_to_message_id || null,
            ]);
            const messageId = result.insertId;
            // Create message_status entries for all conversation members except sender
            await conn.execute(`INSERT INTO message_status (message_id, user_id, status)
         SELECT ?, cm.user_id, 'sent'
         FROM conversation_members cm
         WHERE cm.conversation_id = ? AND cm.user_id != ? AND cm.left_at IS NULL`, [messageId, data.conversation_id, data.sender_id]);
            // Update conversation updated_at
            await conn.execute('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [data.conversation_id]);
            return this.findById(messageId);
        });
    },
    async findById(id) {
        const message = await (0, database_1.queryOne)(`SELECT m.*, u.username as sender_username, u.avatar_url as sender_avatar, u.display_name as sender_display_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.id = ? AND m.deleted_at IS NULL`, [id]);
        if (!message)
            return null;
        // Get reply-to message if exists
        if (message.reply_to_message_id) {
            message.reply_to_message = await this.findById(message.reply_to_message_id);
        }
        return message;
    },
    async getMessages(conversationId, userId, limit = 50, beforeMessageId) {
        let sql = `
      SELECT m.*, u.username as sender_username, u.avatar_url as sender_avatar, u.display_name as sender_display_name,
             ms.status
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      LEFT JOIN message_status ms ON ms.message_id = m.id AND ms.user_id = ?
      WHERE m.conversation_id = ? AND m.deleted_at IS NULL
    `;
        const params = [userId, conversationId];
        if (beforeMessageId) {
            sql += ' AND m.id < ?';
            params.push(beforeMessageId);
        }
        sql += ' ORDER BY m.created_at DESC LIMIT ?';
        params.push(limit);
        const messages = await (0, database_1.query)(sql, params);
        // Get reply-to messages
        for (const msg of messages) {
            if (msg.reply_to_message_id) {
                msg.reply_to_message = await this.findById(msg.reply_to_message_id);
            }
        }
        return messages.reverse();
    },
    async getMessageCount(conversationId) {
        const result = await (0, database_1.queryOne)('SELECT COUNT(*) as count FROM messages WHERE conversation_id = ? AND deleted_at IS NULL', [conversationId]);
        return result?.count || 0;
    },
    async markAsDelivered(messageId, userId) {
        await (0, database_1.execute)(`UPDATE message_status SET status = 'delivered', status_at = CURRENT_TIMESTAMP
       WHERE message_id = ? AND user_id = ? AND status = 'sent'`, [messageId, userId]);
        // Also update messages table delivered_at if all recipients have received
        const [undeliveredCount] = await (0, database_1.query)('SELECT COUNT(*) as count FROM message_status WHERE message_id = ? AND status = ?', [messageId, 'sent']);
        if (undeliveredCount[0].count === 0) {
            await (0, database_1.execute)('UPDATE messages SET delivered_at = CURRENT_TIMESTAMP WHERE id = ? AND delivered_at IS NULL', [messageId]);
        }
    },
    async markAsSeen(messageId, userId) {
        await (0, database_1.execute)(`UPDATE message_status SET status = 'seen', status_at = CURRENT_TIMESTAMP
       WHERE message_id = ? AND user_id = ? AND status != 'seen'`, [messageId, userId]);
        // Also update messages table seen_at if all recipients have seen
        const [unseenCount] = await (0, database_1.query)('SELECT COUNT(*) as count FROM message_status WHERE message_id = ? AND status != ?', [messageId, 'seen']);
        if (unseenCount[0].count === 0) {
            await (0, database_1.execute)('UPDATE messages SET seen_at = CURRENT_TIMESTAMP WHERE id = ? AND seen_at IS NULL', [messageId]);
        }
    },
    async markConversationAsSeen(conversationId, userId) {
        await (0, database_1.execute)(`UPDATE message_status ms
       JOIN messages m ON m.id = ms.message_id
       SET ms.status = 'seen', ms.status_at = CURRENT_TIMESTAMP
       WHERE m.conversation_id = ? AND ms.user_id = ? AND ms.status != 'seen'`, [conversationId, userId]);
        // Update messages table
        await (0, database_1.execute)(`UPDATE messages SET seen_at = CURRENT_TIMESTAMP
       WHERE conversation_id = ? AND seen_at IS NULL
       AND id NOT IN (SELECT message_id FROM message_status WHERE user_id = ? AND status != 'seen')`, [conversationId, userId]);
        // Reset unread count
        await (0, database_1.execute)('UPDATE unread_counts SET count = 0, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND conversation_id = ?', [userId, conversationId]);
    },
    async updateMessage(messageId, userId, content) {
        await (0, database_1.execute)(`UPDATE messages SET content = ?, is_edited = TRUE, edited_at = CURRENT_TIMESTAMP
       WHERE id = ? AND sender_id = ? AND deleted_at IS NULL`, [content, messageId, userId]);
        return this.findById(messageId);
    },
    async deleteMessage(messageId, userId) {
        const result = await (0, database_1.execute)('UPDATE messages SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND sender_id = ?', [messageId, userId]);
        return result.affectedRows > 0;
    },
    async getMessageStatus(messageId) {
        return (0, database_1.query)(`SELECT ms.*, u.username, u.avatar_url
       FROM message_status ms
       JOIN users u ON u.id = ms.user_id
       WHERE ms.message_id = ?`, [messageId]);
    },
    async getUndeliveredMessages(userId, conversationId) {
        let sql = `
      SELECT m.id FROM messages m
      JOIN message_status ms ON ms.message_id = m.id
      WHERE ms.user_id = ? AND ms.status = 'sent' AND m.deleted_at IS NULL
    `;
        const params = [userId];
        if (conversationId) {
            sql += ' AND m.conversation_id = ?';
            params.push(conversationId);
        }
        const results = await (0, database_1.query)(sql, params);
        return results.map((r) => r.id);
    },
    async getUnseenMessages(userId, conversationId) {
        let sql = `
      SELECT m.id FROM messages m
      JOIN message_status ms ON ms.message_id = m.id
      WHERE ms.user_id = ? AND ms.status != 'seen' AND m.deleted_at IS NULL
    `;
        const params = [userId];
        if (conversationId) {
            sql += ' AND m.conversation_id = ?';
            params.push(conversationId);
        }
        const results = await (0, database_1.query)(sql, params);
        return results.map((r) => r.id);
    },
};
exports.default = exports.MessageModel;
//# sourceMappingURL=Message.js.map