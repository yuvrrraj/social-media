import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import MessageModel from '../models/Message';
import ConversationModel from '../models/Conversation';

export const MessageController = {
  async getMessages(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const conversationId = parseInt(req.params.conversationId);
      const limit = parseInt(req.query.limit as string) || 50;
      const beforeMessageId = req.query.before ? parseInt(req.query.before as string) : undefined;

      // Verify membership
      const isMember = await ConversationModel.isMember(conversationId, userId);
      if (!isMember) {
        res.status(403).json({ error: 'Not a member of this conversation' });
        return;
      }

      const messages = await MessageModel.getMessages(conversationId, userId, limit, beforeMessageId);
      res.json({ messages });
    } catch (error) {
      console.error('Get messages error:', error);
      res.status(500).json({ error: 'Failed to get messages' });
    }
  },

  async getMessage(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const messageId = parseInt(req.params.id);

      const message = await MessageModel.findById(messageId);
      if (!message) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }

      // Verify membership
      const isMember = await ConversationModel.isMember(message.conversation_id, userId);
      if (!isMember) {
        res.status(403).json({ error: 'Not authorized to view this message' });
        return;
      }

      res.json({ message });
    } catch (error) {
      console.error('Get message error:', error);
      res.status(500).json({ error: 'Failed to get message' });
    }
  },

  async sendMessage(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { conversationId, content, messageType = 'text', mediaUrl, mediaThumbnail, mediaSize, mediaDuration, replyToMessageId } = req.body;

      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Message content required' });
        return;
      }

      // Verify membership
      const isMember = await ConversationModel.isMember(conversationId, userId);
      if (!isMember) {
        res.status(403).json({ error: 'Not a member of this conversation' });
        return;
      }

      const message = await MessageModel.create({
        conversation_id: conversationId,
        sender_id: userId,
        message_type: messageType,
        content: content.trim(),
        media_url: mediaUrl,
        media_thumbnail: mediaThumbnail,
        media_size: mediaSize,
        media_duration: mediaDuration,
        reply_to_message_id: replyToMessageId,
      });

      res.status(201).json({ message });
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  },

  async editMessage(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const messageId = parseInt(req.params.id);
      const { content } = req.body;

      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Message content required' });
        return;
      }

      const message = await MessageModel.updateMessage(messageId, userId, content.trim());
      if (!message) {
        res.status(404).json({ error: 'Message not found or not authorized' });
        return;
      }

      res.json({ message });
    } catch (error) {
      console.error('Edit message error:', error);
      res.status(500).json({ error: 'Failed to edit message' });
    }
  },

  async deleteMessage(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const messageId = parseInt(req.params.id);

      const message = await MessageModel.findById(messageId);
      if (!message) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }

      if (message.sender_id !== userId) {
        res.status(403).json({ error: 'Not authorized to delete this message' });
        return;
      }

      const deleted = await MessageModel.deleteMessage(messageId, userId);
      if (!deleted) {
        res.status(500).json({ error: 'Failed to delete message' });
        return;
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Delete message error:', error);
      res.status(500).json({ error: 'Failed to delete message' });
    }
  },

  async markAsSeen(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const conversationId = parseInt(req.params.conversationId);
      const { messageId } = req.body;

      // Verify membership
      const isMember = await ConversationModel.isMember(conversationId, userId);
      if (!isMember) {
        res.status(403).json({ error: 'Not a member of this conversation' });
        return;
      }

      if (messageId) {
        await MessageModel.markAsSeen(messageId, userId);
      } else {
        await MessageModel.markConversationAsSeen(conversationId, userId);
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Mark as seen error:', error);
      res.status(500).json({ error: 'Failed to mark as seen' });
    }
  },

  async getMessageStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const messageId = parseInt(req.params.id);

      const message = await MessageModel.findById(messageId);
      if (!message) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }

      // Verify membership
      const isMember = await ConversationModel.isMember(message.conversation_id, userId);
      if (!isMember) {
        res.status(403).json({ error: 'Not authorized to view this message status' });
        return;
      }

      const status = await MessageModel.getMessageStatus(messageId);
      res.json({ status });
    } catch (error) {
      console.error('Get message status error:', error);
      res.status(500).json({ error: 'Failed to get message status' });
    }
  },
};

export default MessageController;