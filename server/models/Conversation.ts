import { query, queryOne, execute, transaction } from '../config/database';

export interface Conversation {
  id: number;
  conversation_type: 'private' | 'group';
  title?: string;
  avatar_url?: string;
  created_by: number;
  created_at: Date;
  updated_at: Date;
}

export interface ConversationMember {
  id: number;
  conversation_id: number;
  user_id: number;
  role: 'member' | 'admin' | 'owner';
  joined_at: Date;
  left_at: Date | null;
  muted_until: Date | null;
  last_read_message_id: number | null;
}

export interface CreateConversationData {
  conversation_type: 'private' | 'group';
  title?: string;
  avatar_url?: string;
  created_by: number;
  member_ids: number[];
}

export interface ConversationWithDetails extends Conversation {
  members: (ConversationMember & { user: { id: number; username: string; display_name?: string; avatar_url?: string; online_status: string; last_seen: Date | null } })[];
  last_message?: {
    id: number;
    content: string;
    message_type: string;
    sender_id: number;
    created_at: Date;
    sender_username: string;
    sender_avatar?: string;
  };
  unread_count: number;
  display_name: string;
  display_avatar?: string;
}

export const ConversationModel = {
  async create(data: CreateConversationData): Promise<Conversation> {
    return transaction(async (conn) => {
      const [result] = await conn.execute(
        `INSERT INTO conversations (conversation_type, title, avatar_url, created_by)
         VALUES (?, ?, ?, ?)`,
        [data.conversation_type, data.title || null, data.avatar_url || null, data.created_by]
      );
      
      const conversationId = (result as any).insertId;
      
      // Add creator as owner
      await conn.execute(
        `INSERT INTO conversation_members (conversation_id, user_id, role)
         VALUES (?, ?, 'owner')`,
        [conversationId, data.created_by]
      );
      
      // Add other members
      for (const memberId of data.member_ids) {
        if (memberId !== data.created_by) {
          await conn.execute(
            `INSERT INTO conversation_members (conversation_id, user_id, role)
             VALUES (?, ?, 'member')`,
            [conversationId, memberId]
          );
        }
      }
      
      return this.findById(conversationId) as Promise<Conversation>;
    });
  },

  async findById(id: number): Promise<Conversation | null> {
    return queryOne('SELECT * FROM conversations WHERE id = ?', [id]);
  },

  async findPrivateConversation(userId1: number, userId2: number): Promise<Conversation | null> {
    return queryOne(
      `SELECT c.* FROM conversations c
       JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = ? AND cm1.left_at IS NULL
       JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = ? AND cm2.left_at IS NULL
       WHERE c.conversation_type = 'private'
       LIMIT 1`,
      [userId1, userId2]
    );
  },

  async getUserConversations(userId: number, limit: number = 50, offset: number = 0): Promise<ConversationWithDetails[]> {
    const conversations = await query(
      `SELECT 
         c.id, c.conversation_type, c.title, c.avatar_url, c.created_by, c.created_at, c.updated_at,
         cm.user_id as current_user_id,
         m.id as last_message_id, m.content as last_message_content, m.message_type as last_message_type,
         m.sender_id as last_message_sender_id, m.created_at as last_message_created_at,
         m.delivered_at as last_message_delivered_at, m.seen_at as last_message_seen_at,
         u.username as last_message_sender_username, u.avatar_url as last_message_sender_avatar,
         COALESCE(uc.count, 0) as unread_count,
         CASE
           WHEN c.conversation_type = 'private' THEN
             (SELECT u2.username FROM conversation_members cm2
              JOIN users u2 ON u2.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id != ? AND cm2.left_at IS NULL
              LIMIT 1)
           ELSE c.title
         END as display_name,
         CASE
           WHEN c.conversation_type = 'private' THEN
             (SELECT u2.avatar_url FROM conversation_members cm2
              JOIN users u2 ON u2.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id != ? AND cm2.left_at IS NULL
              LIMIT 1)
           ELSE c.avatar_url
         END as display_avatar
       FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ? AND cm.left_at IS NULL
       LEFT JOIN messages m ON m.id = (
         SELECT id FROM messages
         WHERE conversation_id = c.id AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 1
       )
       LEFT JOIN users u ON u.id = m.sender_id
       LEFT JOIN unread_counts uc ON uc.user_id = cm.user_id AND uc.conversation_id = c.id
       ORDER BY COALESCE(m.created_at, c.updated_at) DESC
       LIMIT ? OFFSET ?`,
      [userId, userId, userId, limit, offset]
    );
    
    // Get members for each conversation
    for (const conv of conversations) {
      conv.members = await this.getMembers(conv.id);
    }
    
    return conversations as ConversationWithDetails[];
  },

  async getMembers(conversationId: number): Promise<(ConversationMember & { user: any })[]> {
    return query(
      `SELECT cm.*, u.id, u.username, u.display_name, u.avatar_url, u.online_status, u.last_seen
       FROM conversation_members cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.conversation_id = ? AND cm.left_at IS NULL
       ORDER BY cm.role DESC, cm.joined_at ASC`,
      [conversationId]
    );
  },

  async isMember(conversationId: number, userId: number): Promise<boolean> {
    const result = await queryOne(
      'SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL',
      [conversationId, userId]
    );
    return !!result;
  },

  async addMember(conversationId: number, userId: number, role: 'member' | 'admin' = 'member'): Promise<void> {
    await execute(
      `INSERT INTO conversation_members (conversation_id, user_id, role)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE role = VALUES(role), left_at = NULL`,
      [conversationId, userId, role]
    );
  },

  async removeMember(conversationId: number, userId: number): Promise<void> {
    await execute(
      'UPDATE conversation_members SET left_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND user_id = ?',
      [conversationId, userId]
    );
  },

  async updateLastReadMessage(conversationId: number, userId: number, messageId: number): Promise<void> {
    await execute(
      'UPDATE conversation_members SET last_read_message_id = ? WHERE conversation_id = ? AND user_id = ?',
      [messageId, conversationId, userId]
    );
  },

  async updateConversation(conversationId: number, data: { title?: string; avatar_url?: string }): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.title !== undefined) {
      fields.push('title = ?');
      values.push(data.title);
    }
    if (data.avatar_url !== undefined) {
      fields.push('avatar_url = ?');
      values.push(data.avatar_url);
    }
    
    if (fields.length === 0) return;
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(conversationId);
    
    await execute(`UPDATE conversations SET ${fields.join(', ')} WHERE id = ?`, values);
  },

  async getConversationWithMembers(conversationId: number, userId: number): Promise<ConversationWithDetails | null> {
    const conversations = await query(
      `SELECT 
         c.id, c.conversation_type, c.title, c.avatar_url, c.created_by, c.created_at, c.updated_at,
         cm.user_id as current_user_id,
         m.id as last_message_id, m.content as last_message_content, m.message_type as last_message_type,
         m.sender_id as last_message_sender_id, m.created_at as last_message_created_at,
         m.delivered_at as last_message_delivered_at, m.seen_at as last_message_seen_at,
         u.username as last_message_sender_username, u.avatar_url as last_message_sender_avatar,
         COALESCE(uc.count, 0) as unread_count,
         CASE
           WHEN c.conversation_type = 'private' THEN
             (SELECT u2.username FROM conversation_members cm2
              JOIN users u2 ON u2.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id != ? AND cm2.left_at IS NULL
              LIMIT 1)
           ELSE c.title
         END as display_name,
         CASE
           WHEN c.conversation_type = 'private' THEN
             (SELECT u2.avatar_url FROM conversation_members cm2
              JOIN users u2 ON u2.id = cm2.user_id
              WHERE cm2.conversation_id = c.id AND cm2.user_id != ? AND cm2.left_at IS NULL
              LIMIT 1)
           ELSE c.avatar_url
         END as display_avatar
       FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ? AND cm.left_at IS NULL
       LEFT JOIN messages m ON m.id = (
         SELECT id FROM messages
         WHERE conversation_id = c.id AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 1
       )
       LEFT JOIN users u ON u.id = m.sender_id
       LEFT JOIN unread_counts uc ON uc.user_id = cm.user_id AND uc.conversation_id = c.id
       WHERE c.id = ?`,
      [userId, userId, userId, conversationId]
    );
    
    if (conversations.length === 0) return null;
    
    const conv = conversations[0] as ConversationWithDetails;
    conv.members = await this.getMembers(conversationId);
    return conv;
  },

  async getUnreadCount(userId: number): Promise<number> {
    const result = await queryOne(
      'SELECT SUM(count) as total FROM unread_counts WHERE user_id = ?',
      [userId]
    );
    return result?.total || 0;
  },
};

export default ConversationModel;