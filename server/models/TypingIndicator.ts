import { query, queryOne, execute } from '../config/database';

export interface TypingIndicator {
  id: number;
  conversation_id: number;
  user_id: number;
  is_typing: boolean;
  updated_at: Date;
}

export const TypingIndicatorModel = {
  async setTyping(conversationId: number, userId: number, isTyping: boolean): Promise<void> {
    if (isTyping) {
      await execute(
        `INSERT INTO typing_indicators (conversation_id, user_id, is_typing)
         VALUES (?, ?, TRUE)
         ON DUPLICATE KEY UPDATE is_typing = TRUE, updated_at = CURRENT_TIMESTAMP`,
        [conversationId, userId]
      );
    } else {
      await execute(
        'UPDATE typing_indicators SET is_typing = FALSE, updated_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND user_id = ?',
        [conversationId, userId]
      );
    }
  },

  async getTypingUsers(conversationId: number, excludeUserId: number): Promise<TypingIndicator[]> {
    return query(
      `SELECT ti.*, u.username, u.avatar_url
       FROM typing_indicators ti
       JOIN users u ON u.id = ti.user_id
       WHERE ti.conversation_id = ? AND ti.user_id != ? AND ti.is_typing = TRUE
       AND ti.updated_at > DATE_SUB(NOW(), INTERVAL 5 SECOND)`,
      [conversationId, excludeUserId]
    );
  },

  async clearOldTypingIndicators(): Promise<number> {
    const result = await execute(
      'DELETE FROM typing_indicators WHERE updated_at < DATE_SUB(NOW(), INTERVAL 10 SECOND)'
    );
    return (result as any).affectedRows;
  },
};

export default TypingIndicatorModel;