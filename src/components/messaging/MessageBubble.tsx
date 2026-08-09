'use client';

import Image from 'next/image';
import { useState } from 'react';
import { DEFAULT_AVATAR } from '@/lib/constants';
import SharedContentPreview from './SharedContentPreview';

interface MessageBubbleProps {
  message: any;
  isMine: boolean;
  currentUserId: number;
  onRetry: () => void;
}

export default function MessageBubble({ message, isMine, currentUserId, onRetry }: MessageBubbleProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  
  const isPostOrReel = !!(
    message.content?.match(/\/posts\/[a-f0-9]{24}/) || 
    message.content?.match(/\/reels\/[a-f0-9]{24}/)
  );

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = () => {
    if (message.optimistic) return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-500">
        <circle cx="12" cy="12" r="10" />
      </svg>
    );
    if (message.failed) return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-500">
        <circle cx="12" cy="12" r="10" />
        <line x1="15" y1="9" x2="9" y2="15" />
        <line x1="9" y1="9" x2="15" y2="15" />
      </svg>
    );
    if (message.status === 'seen') return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-blue-500">
        <path d="M18 7l-5 5-2-2-5 5" />
      </svg>
    );
    if (message.status === 'delivered') return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-500">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    );
  };

  return (
    <div 
      className={`flex gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
      onContextMenu={(e) => {
        e.preventDefault();
        setShowMenu(true);
        // Position menu near cursor
        const menu = document.getElementById(`message-menu-${message.id}`);
        if (menu) {
          menu.style.left = `${e.clientX}px`;
          menu.style.top = `${e.clientY}px`;
        }
      }}
    >
      {!isMine && !message.deleted_at && (
        <Image 
          src={message.sender_avatar || DEFAULT_AVATAR} 
          alt="" 
          width={28} 
          height={28} 
          className="rounded-full object-cover w-7 h-7 self-end shrink-0" 
        />
      )}
      
      <div className={`flex flex-col gap-0.5 max-w-[75%] ${message.deleted_at ? 'opacity-50' : ''}`}>
        <div 
          className={`rounded-2xl overflow-hidden relative ${
            isPostOrReel
              ? `${message.optimistic ? 'opacity-50' : ''}`
              : `px-3 py-2 text-sm whitespace-pre-wrap ${
                  isMine
                    ? `bg-blue-600 text-white rounded-br-sm ${message.optimistic ? 'opacity-50' : ''} ${message.failed ? 'bg-red-600/80' : ''}`
                    : 'bg-zinc-800 text-white rounded-bl-sm'
                }`
          }`}
        >
          {message.deleted_at ? (
            <span className="text-zinc-400 italic">This message was deleted</span>
          ) : isPostOrReel ? (
            <SharedContentPreview url={message.content} />
          ) : (
            <>
              {message.reply_to_message && (
                <div className="border-l-2 border-zinc-600 pl-2 mb-1 opacity-70 text-xs">
                  <p className="font-medium">{message.reply_to_message.sender_username}</p>
                  <p className="truncate">{message.reply_to_message.content}</p>
                </div>
              )}
              {message.content}
              {message.is_edited && (
                <span className="text-xs opacity-50 ml-1">edited</span>
              )}
            </>
          )}
        </div>
        
        <div className="flex items-center gap-1 px-1">
          <span className="text-xs text-zinc-500">{formatTime(message.created_at)}</span>
          {isMine && !message.deleted_at && (
            <span className="flex items-center gap-0.5">
              {getStatusIcon()}
            </span>
          )}
          {message.failed && isMine && (
            <button 
              onClick={onRetry} 
              className="text-xs text-red-400 hover:text-red-300 ml-1"
            >
              Retry
            </button>
          )}
        </div>

        {/* Message Menu */}
        {showMenu && (
          <div
            id={`message-menu-${message.id}`}
            className="fixed z-50 bg-zinc-800 rounded-xl border border-zinc-700 py-1 shadow-xl min-w-[160px]"
            style={{ left: 0, top: 0 }}
          >
            {!message.deleted_at && !isMine && (
              <button 
                className="w-full px-4 py-2 text-left text-sm hover:bg-zinc-700 flex items-center gap-2"
                onClick={() => { setShowMenu(false); setShowReactions(true); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                React
              </button>
            )}
            {!message.deleted_at && (
              <button 
                className="w-full px-4 py-2 text-left text-sm hover:bg-zinc-700 flex items-center gap-2"
                onClick={() => { setShowMenu(false); navigator.clipboard.writeText(message.content); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                Copy
              </button>
            )}
            {isMine && !message.deleted_at && (
              <>
                <button 
                  className="w-full px-4 py-2 text-left text-sm hover:bg-zinc-700 flex items-center gap-2"
                  onClick={() => { setShowMenu(false); /* Edit handler */ }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  Edit
                </button>
                <button 
                  className="w-full px-4 py-2 text-left text-sm hover:bg-zinc-700 flex items-center gap-2 text-red-400"
                  onClick={() => { setShowMenu(false); /* Delete handler */ }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  Delete
                </button>
              </>
            )}
          </div>
        )}

        {/* Reactions Picker */}
        {showReactions && (
          <div className="absolute bottom-full left-0 mb-2 bg-zinc-800 rounded-full px-3 py-1.5 flex gap-1 shadow-xl border border-zinc-700 z-50">
            {['👍', '❤️', '😂', '😮', '😢', '😡'].map((emoji) => (
              <button
                key={emoji}
                className="text-2xl p-1 hover:scale-125 transition-transform"
                onClick={() => { setShowReactions(false); setShowMenu(false); }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}