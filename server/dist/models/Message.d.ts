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
export declare const MessageModel: {
    create(data: CreateMessageData): Promise<MessageWithSender>;
    findById(id: number): Promise<MessageWithSender | null>;
    getMessages(conversationId: number, userId: number, limit?: number, beforeMessageId?: number): Promise<MessageWithSender[]>;
    getMessageCount(conversationId: number): Promise<number>;
    markAsDelivered(messageId: number, userId: number): Promise<void>;
    markAsSeen(messageId: number, userId: number): Promise<void>;
    markConversationAsSeen(conversationId: number, userId: number): Promise<void>;
    updateMessage(messageId: number, userId: number, content: string): Promise<MessageWithSender | null>;
    deleteMessage(messageId: number, userId: number): Promise<boolean>;
    getMessageStatus(messageId: number): Promise<MessageStatus[]>;
    getUndeliveredMessages(userId: number, conversationId?: number): Promise<number[]>;
    getUnseenMessages(userId: number, conversationId?: number): Promise<number[]>;
};
export default MessageModel;
//# sourceMappingURL=Message.d.ts.map