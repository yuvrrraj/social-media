import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/hooks/useAuth';

interface Message {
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
  edited_at: string | null;
  deleted_at: string | null;
  delivered_at: string | null;
  seen_at: string | null;
  created_at: string;
  updated_at: string;
  sender_username: string;
  sender_avatar?: string;
  sender_display_name?: string;
  reply_to_message?: Message | null;
  status?: 'sent' | 'delivered' | 'seen';
  tempId?: string;
  optimistic?: boolean;
  failed?: boolean;
}

interface Conversation {
  id: number;
  conversation_type: 'private' | 'group';
  title?: string;
  avatar_url?: string;
  created_by: number;
  created_at: string;
  updated_at: string;
  members: any[];
  last_message?: any;
  unread_count: number;
  display_name: string;
  display_avatar?: string;
}

interface UserStatus {
  userId: number;
  status: 'online' | 'offline';
}

interface TypingIndicator {
  conversationId: number;
  userId: number;
  username: string;
  isTyping: boolean;
}

export function useSocket() {
  const { user } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Map<number, Message[]>>(new Map());
  const [typingUsers, setTypingUsers] = useState<Map<number, Set<number>>>(new Map());
  const [userStatuses, setUserStatuses] = useState<Map<number, 'online' | 'offline'>>(new Map());
  const [unreadCounts, setUnreadCounts] = useState<Map<number, number>>(new Map());
  const [error, setError] = useState<string | null>(null);

  // Get Firebase ID token
  useEffect(() => {
    if (user) {
      user.getIdToken().then(setToken).catch(() => setToken(null));
    } else {
      setToken(null);
    }
  }, [user]);

  // Initialize socket connection
  useEffect(() => {
    if (!user || !token) return;

    const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
      setIsConnected(true);
      setError(null);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('Socket connection error:', err);
      setError(err.message);
    });

    socket.on('user_status_changed', (data: UserStatus) => {
      setUserStatuses(prev => {
        const newStatuses = new Map(prev);
        newStatuses.set(data.userId, data.status);
        return newStatuses;
      });
    });

    socket.on('new_message', (data: { message: Message; tempId?: string }) => {
      const { message, tempId } = data;
      setMessages(prev => {
        const newMessages = new Map(prev);
        const convMessages = newMessages.get(message.conversation_id) || [];
        
        // Replace optimistic message with real one if tempId matches
        let updatedMessages = convMessages;
        if (tempId) {
          updatedMessages = convMessages.map(m => 
            m.tempId === tempId ? { ...message, optimistic: false } : m
          );
        }
        
        // Add new message if not already present
        if (!updatedMessages.some(m => m.id === message.id)) {
          updatedMessages = [...updatedMessages, message];
        }
        
        newMessages.set(message.conversation_id, updatedMessages);
        return newMessages;
      });

      // Update conversation list with last message
      setConversations(prev => prev.map(conv => 
        conv.id === message.conversation_id
          ? { ...conv, last_message: message, updated_at: message.created_at }
          : conv
      ));
    });

    socket.on('message_delivered', (data: { messageId: number; userId: number }) => {
      setMessages(prev => {
        const newMessages = new Map(prev);
        for (const [convId, msgs] of newMessages) {
          const updated = msgs.map(m => 
            m.id === data.messageId ? { ...m, delivered_at: new Date().toISOString(), status: 'delivered' as const } : m
          );
          if (updated.some(m => m.id === data.messageId)) {
            newMessages.set(convId, updated);
          }
        }
        return newMessages;
      });
    });

    socket.on('message_seen', (data: { messageId: number; userId: number }) => {
      setMessages(prev => {
        const newMessages = new Map(prev);
        for (const [convId, msgs] of newMessages) {
          const updated = msgs.map(m => 
            m.id === data.messageId ? { ...m, seen_at: new Date().toISOString(), status: 'seen' as const } : m
          );
          if (updated.some(m => m.id === data.messageId)) {
            newMessages.set(convId, updated);
          }
        }
        return newMessages;
      });
    });

    socket.on('conversation_seen', (data: { conversationId: number; userId: number }) => {
      setMessages(prev => {
        const newMessages = new Map(prev);
        const convMessages = newMessages.get(data.conversationId);
        if (convMessages) {
          const updated = convMessages.map(m => 
            m.sender_id !== data.userId ? { ...m, seen_at: new Date().toISOString(), status: 'seen' as const } : m
          );
          newMessages.set(data.conversationId, updated);
        }
        return newMessages;
      });
      
      setUnreadCounts(prev => {
        const newCounts = new Map(prev);
        newCounts.set(data.conversationId, 0);
        return newCounts;
      });
    });

    socket.on('message_edited', (data: { message: Message }) => {
      setMessages(prev => {
        const newMessages = new Map(prev);
        const convMessages = newMessages.get(data.message.conversation_id);
        if (convMessages) {
          const updated = convMessages.map(m => 
            m.id === data.message.id ? { ...m, ...data.message, is_edited: true } : m
          );
          newMessages.set(data.message.conversation_id, updated);
        }
        return newMessages;
      });
    });

    socket.on('message_deleted', (data: { messageId: number; conversationId: number }) => {
      setMessages(prev => {
        const newMessages = new Map(prev);
        const convMessages = newMessages.get(data.conversationId);
        if (convMessages) {
          const updated = convMessages.filter(m => m.id !== data.messageId);
          newMessages.set(data.conversationId, updated);
        }
        return newMessages;
      });
    });

    socket.on('user_typing', (data: TypingIndicator) => {
      setTypingUsers(prev => {
        const newTyping = new Map(prev);
        let userSet = newTyping.get(data.conversationId) || new Set();
        if (data.isTyping) {
          userSet = new Set(userSet).add(data.userId);
        } else {
          userSet = new Set(userSet);
          userSet.delete(data.userId);
        }
        newTyping.set(data.conversationId, userSet);
        return newTyping;
      });
    });

    socket.on('user_joined_conversation', (data: { conversationId: number; userId: number; username: string }) => {
      // Could show a system message
      console.log('User joined conversation:', data);
    });

    socket.on('notification', (data: any) => {
      // Handle push notifications for offline users
      console.log('Notification received:', data);
    });

    // Load initial conversations
    loadConversations();

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [user, token]);

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/conversations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.conversations) {
        setConversations(data.conversations);
        // Initialize unread counts
        const counts = new Map<number, number>();
        data.conversations.forEach((c: Conversation) => {
          counts.set(c.id, c.unread_count || 0);
        });
        setUnreadCounts(counts);
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  }, [token]);

  const joinConversation = useCallback((conversationId: number) => {
    if (!socketRef.current?.connected) return;
    setActiveConversationId(conversationId);
    socketRef.current.emit('join_conversation', { conversationId });
    
    // Load messages for this conversation
    loadMessages(conversationId);
  }, []);

  const leaveConversation = useCallback((conversationId: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('leave_conversation', { conversationId });
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
  }, [activeConversationId]);

  const loadMessages = useCallback(async (conversationId: number, beforeMessageId?: number) => {
    if (!token) return;
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (beforeMessageId) params.append('before', beforeMessageId.toString());
      
      const response = await fetch(`/api/conversations/${conversationId}/messages?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.messages) {
        setMessages(prev => {
          const newMessages = new Map(prev);
          const existing = newMessages.get(conversationId) || [];
          // Prepend older messages (for infinite scroll)
          newMessages.set(conversationId, beforeMessageId 
            ? [...data.messages, ...existing] 
            : data.messages
          );
          return newMessages;
        });
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, [token]);

  const sendMessage = useCallback(async (data: {
    conversationId: number;
    content: string;
    messageType?: 'text' | 'image' | 'video' | 'audio' | 'file';
    mediaUrl?: string;
    mediaThumbnail?: string;
    mediaSize?: number;
    mediaDuration?: number;
    replyToMessageId?: number;
  }) => {
    if (!socketRef.current?.connected) {
      setError('Not connected');
      return;
    }

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Add optimistic message immediately
    const optimisticMessage: Message = {
      id: Date.now(), // temporary ID
      conversation_id: data.conversationId,
      sender_id: parseInt(user!.uid), // Firebase uses uid
      message_type: data.messageType || 'text',
      content: data.content,
      media_url: data.mediaUrl,
      media_thumbnail: data.mediaThumbnail,
      media_size: data.mediaSize,
      media_duration: data.mediaDuration,
      reply_to_message_id: data.replyToMessageId,
      is_edited: false,
      edited_at: null,
      deleted_at: null,
      delivered_at: null,
      seen_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sender_username: user!.displayName || user!.email?.split('@')[0] || 'User',
      sender_avatar: user!.photoURL ?? undefined,
      sender_display_name: user!.displayName ?? undefined,
      tempId,
      optimistic: true,
    };

    setMessages(prev => {
      const newMessages = new Map(prev);
      const convMessages = newMessages.get(data.conversationId) || [];
      newMessages.set(data.conversationId, [...convMessages, optimisticMessage]);
      return newMessages;
    });

    // Send via socket
    socketRef.current.emit('send_message', { ...data, tempId });
  }, [user]);

  const startTyping = useCallback((conversationId: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('typing_start', { conversationId });
  }, []);

  const stopTyping = useCallback((conversationId: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('typing_stop', { conversationId });
  }, []);

  const markAsSeen = useCallback((conversationId: number, messageId?: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('mark_seen', { conversationId, messageId });
  }, []);

  const markAsDelivered = useCallback((messageId: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('mark_delivered', { messageId });
  }, []);

  const editMessage = useCallback((messageId: number, content: string) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('edit_message', { messageId, content });
  }, []);

  const deleteMessage = useCallback((messageId: number) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('delete_message', { messageId });
  }, []);

  const createConversation = useCallback(async (data: {
    participantId?: number;
    participantIds?: number[];
    conversationType?: 'private' | 'group';
    title?: string;
    avatarUrl?: string;
  }) => {
    if (!token) return null;
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (result.conversation) {
        setConversations(prev => [result.conversation, ...prev]);
        return result.conversation;
      }
    } catch (err) {
      console.error('Failed to create conversation:', err);
    }
    return null;
  }, [token]);

  const searchUsers = useCallback(async (query: string) => {
    if (!token || query.length < 2) return [];
    try {
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      return data.users || [];
    } catch (err) {
      console.error('Failed to search users:', err);
      return [];
    }
  }, [token]);

  const getConversationMessages = useCallback((conversationId: number): Message[] => {
    return messages.get(conversationId) || [];
  }, [messages]);

  const getTypingUsers = useCallback((conversationId: number): number[] => {
    return Array.from(typingUsers.get(conversationId) || []);
  }, [typingUsers]);

  const isUserOnline = useCallback((userId: number): boolean => {
    return userStatuses.get(userId) === 'online';
  }, [userStatuses]);

  const getUnreadCount = useCallback((conversationId: number): number => {
    return unreadCounts.get(conversationId) || 0;
  }, [unreadCounts]);

  const getTotalUnreadCount = useCallback((): number => {
    let total = 0;
    for (const count of unreadCounts.values()) {
      total += count;
    }
    return total;
  }, [unreadCounts]);

  return {
    // Connection state
    isConnected,
    error,
    
    // Conversations
    conversations,
    activeConversationId,
    setActiveConversationId,
    loadConversations,
    createConversation,
    searchUsers,
    joinConversation,
    leaveConversation,
    
    // Messages
    messages,
    getConversationMessages,
    loadMessages,
    sendMessage,
    editMessage,
    deleteMessage,
    markAsSeen,
    markAsDelivered,
    
    // Typing
    typingUsers,
    getTypingUsers,
    startTyping,
    stopTyping,
    
    // Presence
    userStatuses,
    isUserOnline,
    
    // Unread counts
    unreadCounts,
    getUnreadCount,
    getTotalUnreadCount,
  };
}

export default useSocket;