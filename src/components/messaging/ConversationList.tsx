'use client';

import Image from 'next/image';
import { DEFAULT_AVATAR } from '@/lib/constants';

interface ConversationListProps {
  conversations: any[];
  onOpenChat: (conversation: any) => void;
  getUnreadCount: (conversationId: number) => number;
  isUserOnline: (userId: number) => boolean;
}

export default function ConversationList({ conversations, onOpenChat, getUnreadCount, isUserOnline }: ConversationListProps) {
  const formatTime = (dateString: string | undefined) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (days < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-zinc-500">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <p className="text-sm">No messages yet</p>
        <button onClick={() => window.location.href = '/search'} className="text-blue-400 text-sm">Find people to message</button>
      </div>
    );
  }

  return (
    <div className="divide-y divide-zinc-800">
      {conversations.map((conv) => {
        const otherMember = conv.members?.find((m: any) => m.user_id !== conv.members?.[0]?.user_id);
        const otherUser = otherMember?.user;
        const unread = getUnreadCount(conv.id);
        const online = otherUser ? isUserOnline(otherUser.id) : false;
        
        return (
          <button
            key={conv.id}
            onClick={() => onOpenChat(conv)}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900 transition-colors text-left group"
          >
            <div className="relative shrink-0">
              <Image 
                src={otherUser?.avatar_url || conv.display_avatar || DEFAULT_AVATAR} 
                alt={otherUser?.username || conv.display_name || "user"} 
                width={48} 
                height={48} 
                className="rounded-full object-cover w-12 h-12" 
              />
              {online && (
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-black" />
              )}
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-blue-500 rounded-full text-xs flex items-center justify-center font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className={`text-sm truncate ${unread > 0 ? 'font-bold text-white' : 'font-medium text-zinc-200'}`}>
                  {otherUser?.username || conv.display_name}
                </p>
                <p className="text-xs text-zinc-600 shrink-0 whitespace-nowrap">
                  {formatTime(conv.last_message?.created_at || conv.updated_at)}
                </p>
              </div>
              <p className="text-xs text-zinc-500 truncate flex items-center gap-1">
                {conv.last_message?.sender_id === otherUser?.id && !conv.last_message?.sender_id?.toString().includes(conv.members?.[0]?.user_id) && (
                  <span className="font-medium">You: </span>
                )}
                {conv.last_message?.content || 'No messages yet'}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}