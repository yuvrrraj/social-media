export interface TypingIndicator {
    id: number;
    conversation_id: number;
    user_id: number;
    is_typing: boolean;
    updated_at: Date;
}
export declare const TypingIndicatorModel: {
    setTyping(conversationId: number, userId: number, isTyping: boolean): Promise<void>;
    getTypingUsers(conversationId: number, excludeUserId: number): Promise<TypingIndicator[]>;
    clearOldTypingIndicators(): Promise<number>;
};
export default TypingIndicatorModel;
//# sourceMappingURL=TypingIndicator.d.ts.map