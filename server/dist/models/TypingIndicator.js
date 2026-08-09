"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypingIndicatorModel = void 0;
const database_1 = require("../config/database");
exports.TypingIndicatorModel = {
    async setTyping(conversationId, userId, isTyping) {
        if (isTyping) {
            await (0, database_1.execute)(`INSERT INTO typing_indicators (conversation_id, user_id, is_typing)
         VALUES (?, ?, TRUE)
         ON DUPLICATE KEY UPDATE is_typing = TRUE, updated_at = CURRENT_TIMESTAMP`, [conversationId, userId]);
        }
        else {
            await (0, database_1.execute)('UPDATE typing_indicators SET is_typing = FALSE, updated_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND user_id = ?', [conversationId, userId]);
        }
    },
    async getTypingUsers(conversationId, excludeUserId) {
        return (0, database_1.query)(`SELECT ti.*, u.username, u.avatar_url
       FROM typing_indicators ti
       JOIN users u ON u.id = ti.user_id
       WHERE ti.conversation_id = ? AND ti.user_id != ? AND ti.is_typing = TRUE
       AND ti.updated_at > DATE_SUB(NOW(), INTERVAL 5 SECOND)`, [conversationId, excludeUserId]);
    },
    async clearOldTypingIndicators() {
        const result = await (0, database_1.execute)('DELETE FROM typing_indicators WHERE updated_at < DATE_SUB(NOW(), INTERVAL 10 SECOND)');
        return result.affectedRows;
    },
};
exports.default = exports.TypingIndicatorModel;
//# sourceMappingURL=TypingIndicator.js.map