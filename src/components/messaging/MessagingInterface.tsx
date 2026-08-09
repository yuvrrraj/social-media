'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSocket } from '@/hooks/useSocket';
import { DEFAULT_AVATAR } from '@/lib/constants';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import ConversationList from './ConversationList';
import TypingIndicator from './TypingIndicator';

export default function MessagingInterface() {
  const router = useRouter();
  const {
    isConnected,
    conversations,
    activeConversationId,
    setActiveConversationId,
    messages,
    getConversationMessages,
    loadMessages,
    sendMessage,
    startTyping,
    stopTyping,
    markAsSeen,
    getTypingUsers,
    isUserOnline,
    getUnreadCount,
    createConversation,
    searchUsers,
    joinConversation,
    leaveConversation,
    error,
  } = useSocket();

  const [activeUser, setActiveUser] = useState<any>(null);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const activeConversation = useMemo(() => 
    conversations.find(c => c.id === activeConversationId), 
    [conversations, activeConversationId]
  );

  const conversationMessages = getConversationMessages(activeConversationId || 0);
  const typingUserIds = getTypingUsers(activeConversationId || 0);
  const typingUsers = typingUserIds
    .map(id => conversations.find(c => c.members?.some((m: any) => m.user_id === id))?.members?.find((m: any) => m.user_id === id)?.user)
    .filter(Boolean);

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [conversationMessages, scrollToBottom, typingUsers]);

  // Setup infinite scroll observer
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        if (target.isIntersecting && hasMoreMessages && !isLoadingMessages && conversationMessages.length > 0) {
          const firstMessage = conversationMessages[0];
          if (firstMessage?.id) {
            loadMoreMessages(firstMessage.id);
          }
        }
      },
      { root: container, threshold: 0.1 }
    );

    const sentinel = document.getElementById('scroll-sentinel');
    if (sentinel) observerRef.current.observe(sentinel);

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [conversationMessages, hasMoreMessages, isLoadingMessages]);

  const loadMoreMessages = async (beforeMessageId: number) => {
    if (!activeConversationId) return;
    setIsLoadingMessages(true);
    await loadMessages(activeConversationId, beforeMessageId);
    setIsLoadingMessages(false);
    
    // Check if we got fewer messages than limit (no more messages)
    const newMessages = getConversationMessages(activeConversationId);
    const oldCount = conversationMessages.length;
    if (newMessages.length - oldCount < 50) {
      setHasMoreMessages(false);
    }
  };

  const handleOpenChat = async (conversation: any) => {
    const otherUser = conversation.members?.find((m: any) => m.user_id !== conversation.members?.[0]?.user_id)?.user;
    if (otherUser) {
      setActiveUser({
        ...otherUser,
        _id: otherUser.id,
        username: otherUser.username,
        avatar: otherUser.avatar_url,
      });
    }
    setActiveConversationId(conversation.id);
    joinConversation(conversation.id);
    setHasMoreMessages(true);
  };

  const handleCloseChat = () => {
    if (activeConversationId) {
      leaveConversation(activeConversationId);
    }
    setActiveConversationId(null);
    setActiveUser(null);
  };

  const handleSearchUsers = async (query: string) => {
    setSearchQuery(query);
    if (query.length >= 2) {
      const results = await searchUsers(query);
      setSearchResults(results);
    } else {
      setSearchResults([]);
    }
  };

  const handleStartNewChat = async (user: any) => {
    const conversation = await createConversation({
      participantId: user.id,
      conversationType: 'private',
    });
    if (conversation) {
      setShowUserSearch(false);
      setSearchQuery('');
      setSearchResults([]);
      handleOpenChat(conversation);
    }
  };

  const handleSendMessage = (content: string, options?: any) => {
    if (!activeConversationId) return;
    sendMessage({
      conversationId: activeConversationId,
      content,
      ...options,
    });
  };

  const handleTyping = () => {
    if (!activeConversationId) return;
    startTyping(activeConversationId);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping(activeConversationId);
    }, 2000);
  };

  const handleMessageSeen = () => {
    if (activeConversationId) {
      markAsSeen(activeConversationId);
    }
  };

  // Mark messages as seen when conversation is active
  useEffect(() => {
    if (activeConversationId && conversationMessages.length > 0) {
      handleMessageSeen();
    }
  }, [activeConversationId, conversationMessages.length]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (activeConversationId) {
        leaveConversation(activeConversationId);
      }
    };
  }, []);

  if (activeConversationId && activeUser) {
    return (
      <div className="fixed inset-0 z-[60] bg-black flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 shrink-0">
          <button 
            onClick={handleCloseChat} 
            className="text-white mr-1 p-1 rounded-full hover:bg-zinc-800"
            aria-label="Back to conversations"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
            </svg>
          </button>
          <button 
            onClick={() => router.push(`/profile/${activeUser.username}`)} 
            className="flex items-center gap-2 flex-1"
          >
            <Image 
              src={activeUser.avatar || DEFAULT_AVATAR} 
              alt={activeUser.username || ""} 
              width={36} 
              height={36} 
              className="rounded-full object-cover w-9 h-9" 
            />
            <div className="text-left min-w-0">
              <p className="font-semibold text-sm leading-tight truncate">{activeUser.username}</p>
              <TypingIndicator users={typingUsers} />
            </div>
          </button>
        </div>

        {/* Messages */}
        <div 
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto px-4 py-3 space-y-2"
          onScroll={handleMessageSeen}
        >
          <div id="scroll-sentinel" style={{ height: '20px' }} />
          
          {isLoadingMessages && (
            <div className="space-y-3 animate-pulse pt-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
                  <div className="h-8 bg-zinc-800 rounded-2xl" style={{ width: `${35 + i * 8}%` }} />
                </div>
              ))}
            </div>
          )}
          
          {!isLoadingMessages && conversationMessages.length === 0 && (
            <p className="text-center text-zinc-600 text-sm py-8">No messages yet. Say hi! 👋</p>
          )}
          
          {conversationMessages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMine={msg.sender_id === activeUser?._id}
              currentUserId={activeUser?._id}
              onRetry={() => handleSendMessage(msg.content, { tempId: msg.tempId })}
            />
          ))}
          
          {typingUsers.length > 0 && (
            <TypingIndicator users={typingUsers} />
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <MessageInput
          onSend={handleSendMessage}
          onTyping={handleTyping}
          disabled={!isConnected}
          placeholder={isConnected ? "Message..." : "Connecting..."}
        />
      </div>
    );
  }

  // Conversations List View
  return (
    <div className="max-w-xl mx-auto h-screen flex flex-col">
      <div className="px-4 py-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <h1 className="text-lg font-bold">Messages</h1>
        <button 
          onClick={() => setShowUserSearch(true)} 
          className="text-zinc-400 hover:text-white p-2 rounded-full hover:bg-zinc-800"
          aria-label="New message"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            <path d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
        </button>
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-900/30 border-b border-red-800 text-red-400 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => window.location.reload()} className="text-red-400 hover:text-red-300">Retry</button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        <ConversationList
          conversations={conversations}
          onOpenChat={handleOpenChat}
          getUnreadCount={getUnreadCount}
          isUserOnline={isUserOnline}
        />
      </div>

      {/* New Chat Modal */}
      {showUserSearch && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="font-semibold">New Message</h2>
              <button onClick={() => setShowUserSearch(false)} className="text-zinc-400 hover:text-white">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="px-4 py-3 border-b border-zinc-800">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchUsers(e.target.value)}
                placeholder="Search users..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-zinc-500"
                autoFocus
              />
            </div>
            <div className="max-h-96 overflow-y-auto">
              {searchResults.length === 0 && searchQuery.length >= 2 ? (
                <p className="text-center text-zinc-500 py-8">No users found</p>
              ) : (
                <div className="divide-y divide-zinc-800">
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleStartNewChat(user)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-800 transition-colors text-left"
                    >
                      <Image 
                        src={user.avatar_url || DEFAULT_AVATAR} 
                        alt={user.username} 
                        width={48} 
                        height={48} 
                        className="rounded-full object-cover w-12 h-12" 
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white truncate">@{user.username}</p>
                        {user.display_name && (
                          <p className="text-xs text-zinc-500 truncate">{user.display_name}</p>
                        )}
                      </div>
                      <span className={`w-2 h-2 rounded-full ${isUserOnline(user.id) ? 'bg-green-500' : 'bg-zinc-600'}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}