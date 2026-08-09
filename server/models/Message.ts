import { query, queryOne, execute, transaction } from '../config/database';

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  message_type: 'text' | 'image' | 'video' | 'audio' | 'file' | 'system';
  content: string;
  media_url?: string;
  media_thumbnail?: string;
  media_size?: number;
  media_duration?: number;
  reply_to_message_id?: number;
  is_edited: boolean;
  edited_at: Date | null;
  deleted_at: Date | null;
  delivered_at: Date | null;
  seen_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface MessageWithSender extends Message {
  sender_username: string;
  sender_avatar?: string;
  sender_display_name?: string;
  reply_to_message?: MessageWithSender | null;
  status?: 'sent' | 'delivered' | 'seen';
}

export interface CreateMessageData {
  conversation_id: number;
  sender_id: number;
  message_type: 'text' | 'image' | 'video' | 'audio' | 'file' | 'system';
  content: string;
  media_url?: string;
  media_thumbnail?: string;
  media_size?: number;
  media_duration?: number;
  reply_to_message_id?: number;
}

export interface MessageStatus {
  id: number;
  message_id: number;
  user_id: number;
  status: 'sent' | 'delivered' | 'seen';
  status_at: Date;
}

export const MessageModel = {
  async create(data: CreateMessageData): Promise<MessageWithSender> {
    return transaction(async (conn) => {
      const [result] = await conn.execute(
        `INSERT INTO messages (conversation_id, sender_id, message_type, content, media_url, media_thumbnail, media_size, media_duration, reply_to_message_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.conversation_id,
          data.sender_id,
          data.message_type,
          data.content,
          data.media_url || null,
          data.media_thumbnail || null,
          data.media_size || null,
          data.media_duration || null,
          data.reply_to_message_id || null,
        ]
      );
      
      const messageId = (result as any).insertId;
      
      // Create message_status entries for all conversation members except sender
      await conn.execute(
        `INSERT INTO message_status (message_id, user_id, status)
         SELECT ?, cm.user_id, 'sent'
         FROM conversation_members cm
         WHERE cm.conversation_id = ? AND cm.user_id != ? AND cm.left_at IS NULL`,
        [messageId, data.conversation_id, data.sender_id]
      );
      
      // Update conversation updated_at
      await conn.execute(
        'UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [data.conversation_id]
      );
      
      return this.findById(messageId) as Promise<MessageWithSender>;
    });
  },

  async findById(id: number): Promise<MessageWithSender | null> {
    const message = await queryOne(
      `SELECT m.*, u.username as sender_username, u.avatar_url as sender_avatar, u.display_name as sender_display_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.id = ? AND m.deleted_at IS NULL`,
      [id]
    );
    
    if (!message) return null;
    
    // Get reply-to message if exists
    if (message.reply_to_message_id) {
      message.reply_to_message = await this.findById(message.reply_to_message_id);
    }
    
    return message as MessageWithSender;
  },

  async getMessages(
    conversationId: number,
    userId: number,
    limit: number = 50,
    beforeMessageId?: number
  ): Promise<MessageWithSender[]> {
    let sql = `
      SELECT m.*, u.username as sender_username, u.avatar_url as sender_avatar, u.display_name as sender_display_name,
             ms.status
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      LEFT JOIN message_status ms ON ms.message_id = m.id AND ms.user_id = ?
      WHERE m.conversation_id = ? AND m.deleted_at IS NULL
    `;
    
    const params: any[] = [userId, conversationId];
    
    if (beforeMessageId) {
      sql += ' AND m.id < ?';
      params.push(beforeMessageId);
    }
    
    sql += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(limit);
    
    const messages = await query(sql, params);
    
    // Get reply-to messages
    for (const msg of messages) {
      if (msg.reply_to_message_id) {
        msg.reply_to_message = await this.findById(msg.reply_to_message_id);
      }
    }
    
    return messages.reverse() as MessageWithSender[];
  },

  async getMessageCount(conversationId: number): Promise<number> {
    const result = await queryOne(
      'SELECT COUNT(*) as count FROM messages WHERE conversation_id = ? AND deleted_at IS NULL',
      [conversationId]
    );
    return result?.count || 0;
  },

  async markAsDelivered(messageId: number, userId: number): Promise<void> {
    await execute(
      `UPDATE message_status SET status = 'delivered', status_at = CURRENT_TIMESTAMP
       WHERE message_id = ? AND user_id = ? AND status = 'sent'`,
      [messageId, userId]
    );
    
    // Also update messages table delivered_at if all recipients have received
    const [undeliveredCount] = await query(
      'SELECT COUNT(*) as count FROM message_status WHERE message_id = ? AND status = ?',
      [messageId, 'sent']
    );
    
    if (undeliveredCount[0].count === 0) {
      await execute(
        'UPDATE messages SET delivered_at = CURRENT_TIMESTAMP WHERE id = ? AND delivered_at IS NULL',
        [messageId]
      );
    }
  },

  async markAsSeen(messageId: number, userId: number): Promise<void> {
    await execute(
      `UPDATE message_status SET status = 'seen', status_at = CURRENT_TIMESTAMP
       WHERE message_id = ? AND user_id = ? AND status != 'seen'`,
      [messageId, userId]
    );
    
    // Also update messages table seen_at if all recipients have seen
    const [unseenCount] = await query(
      'SELECT COUNT(*) as count FROM message_status WHERE message_id = ? AND status != ?',
      [messageId, 'seen']
    );
    
    if (unseenCount[0].count === 0) {
      await execute(
        'UPDATE messages SET seen_at = CURRENT_TIMESTAMP WHERE id = ? AND seen_at IS NULL',
        [messageId]
      );
    }
  },

  async markConversationAsSeen(conversationId: number, userId: number): Promise<void> {
    await execute(
      `UPDATE message_status ms
       JOIN messages m ON m.id = ms.message_id
       SET ms.status = 'seen', ms.status_at = CURRENT_TIMESTAMP
       WHERE m.conversation_id = ? AND ms.user_id = ? AND ms.status != 'seen'`,
      [conversationId, userId]
    );
    
    // Update messages table
    await execute(
      `UPDATE messages SET seen_at = CURRENT_TIMESTAMP
       WHERE conversation_id = ? AND seen_at IS NULL
       AND id NOT IN (SELECT message_id FROM message_status WHERE user_id = ? AND status != 'seen')`,
      [conversationId, userId]
    );
    
    // Reset unread count
    await execute(
      'UPDATE unread_counts SET count = 0, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND conversation_id = ?',
      [userId, conversationId]
    );
  },

  async updateMessage(messageId: number, userId: number, content: string): Promise<MessageWithSender | null> {
    await execute(
      `UPDATE messages SET content = ?, is_edited = TRUE, edited_at = CURRENT_TIMESTAMP
       WHERE id = ? AND sender_id = ? AND deleted_at IS NULL`,
      [content, messageId, userId]
    );
    return this.findById(messageId);
  },

  async deleteMessage(messageId: number, userId: number): Promise<boolean> {
    const result = await execute(
      'UPDATE messages SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND sender_id = ?',
      [messageId, userId]
    );
    return (result as any).affectedRows > 0;
  },

  async getMessageStatus(messageId: number): Promise<MessageStatus[]> {
    return query(
      `SELECT ms.*, u.username, u.avatar_url
       FROM message_status ms
       JOIN users u ON u.id = ms.user_id
       WHERE ms.message_id = ?`,
      [messageId]
    );
  },

  async getUndeliveredMessages(userId: number, conversationId?: number): Promise<number[]> {
    let sql = `
      SELECT m.id FROM messages m
      JOIN message_status ms ON ms.message_id = m.id
      WHERE ms.user_id = ? AND ms.status = 'sent' AND m.deleted_at IS NULL
    `;
    const params: any[] = [userId];
    
    if (conversationId) {
      sql += ' AND m.conversation_id = ?';
      params.push(conversationId);
    }
    
    const results = await query(sql, params);
    return results.map((r: any) => r.id);
  },

  async getUnseenMessages(userId: number, conversationId?: number): Promise<number[]> {
    let sql = `
      SELECT m.id FROM messages m
      JOIN message_status ms ON ms.message_id = m.id
      WHERE ms.user_id = ? AND ms.status != 'seen' AND m.deleted_at IS NULL
    `;
    const params: any[] = [userId];
    
    if (conversationId) {
      sql += ' AND m.conversation_id = ?';
      params.push(conversationId);
    }
    
    const results = await query(sql, params);
    return results.map((r: any) => r.id);
  },
};

export default MessageModel;