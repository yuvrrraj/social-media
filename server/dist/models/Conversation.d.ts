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
    members: (ConversationMember & {
        user: {
            id: number;
            username: string;
            display_name?: string;
            avatar_url?: string;
            online_status: string;
            last_seen: Date | null;
        };
    })[];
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
export declare const ConversationModel: {
    create(data: CreateConversationData): Promise<Conversation>;
    findById(id: number): Promise<Conversation | null>;
    findPrivateConversation(userId1: number, userId2: number): Promise<Conversation | null>;
    getUserConversations(userId: number, limit?: number, offset?: number): Promise<ConversationWithDetails[]>;
    getMembers(conversationId: number): Promise<(ConversationMember & {
        user: any;
    })[]>;
    isMember(conversationId: number, userId: number): Promise<boolean>;
    addMember(conversationId: number, userId: number, role?: "member" | "admin"): Promise<void>;
    removeMember(conversationId: number, userId: number): Promise<void>;
    updateLastReadMessage(conversationId: number, userId: number, messageId: number): Promise<void>;
    updateConversation(conversationId: number, data: {
        title?: string;
        avatar_url?: string;
    }): Promise<void>;
    getConversationWithMembers(conversationId: number, userId: number): Promise<ConversationWithDetails | null>;
    getUnreadCount(userId: number): Promise<number>;
};
export default ConversationModel;
//# sourceMappingURL=Conversation.d.ts.map