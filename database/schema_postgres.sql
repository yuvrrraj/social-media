-- PostgreSQL Database Schema for Real-Time Messaging System
-- Run this in Fly.io PostgreSQL: flyctl postgres connect -a social-media-db < schema_postgres.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    avatar_url VARCHAR(500),
    bio TEXT,
    online_status VARCHAR(20) DEFAULT 'offline' CHECK (online_status IN ('online', 'offline', 'away')),
    last_seen TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_online_status ON users(online_status);
CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id BIGSERIAL PRIMARY KEY,
    conversation_type VARCHAR(20) DEFAULT 'private' CHECK (conversation_type IN ('private', 'group')),
    title VARCHAR(255) NULL,
    avatar_url VARCHAR(500) NULL,
    created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_conversations_created_by ON conversations(created_by);
CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at);

-- Conversation members table
CREATE TABLE IF NOT EXISTS conversation_members (
    id BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) DEFAULT 'member' CHECK (role IN ('member', 'admin', 'owner')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    muted_until TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    last_read_message_id BIGINT NULL DEFAULT NULL,
    UNIQUE(conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_conversation_id ON conversation_members(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_members_user_id ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_members_last_read_message_id ON conversation_members(last_read_message_id);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message_type VARCHAR(20) DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video', 'audio', 'file', 'system')),
    content TEXT NOT NULL,
    media_url VARCHAR(500) NULL,
    media_thumbnail VARCHAR(500) NULL,
    media_size BIGINT NULL,
    media_duration INT NULL,
    reply_to_message_id BIGINT NULL REFERENCES messages(id) ON DELETE SET NULL,
    is_edited BOOLEAN DEFAULT FALSE,
    edited_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    delivered_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    seen_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_delivered_at ON messages(delivered_at);
CREATE INDEX IF NOT EXISTS idx_messages_seen_at ON messages(seen_at);
CREATE INDEX IF NOT EXISTS idx_messages_reply_to ON messages(reply_to_message_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at DESC);

-- Message status tracking (for delivered/seen receipts per user)
CREATE TABLE IF NOT EXISTS message_status (
    id BIGSERIAL PRIMARY KEY,
    message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'seen')),
    status_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_status_message_id ON message_status(message_id);
CREATE INDEX IF NOT EXISTS idx_message_status_user_id ON message_status(user_id);
CREATE INDEX IF NOT EXISTS idx_message_status_status ON message_status(status);

-- User sessions (for Socket.IO connection tracking)
CREATE TABLE IF NOT EXISTS user_sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    socket_id VARCHAR(128) NOT NULL UNIQUE,
    device_info JSONB NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    connected_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    disconnected_at TIMESTAMP WITH TIME ZONE NULL DEFAULT NULL,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);

-- Typing indicators
CREATE TABLE IF NOT EXISTS typing_indicators (
    id BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_typing BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_typing_indicators_conversation_id ON typing_indicators(conversation_id);
CREATE INDEX IF NOT EXISTS idx_typing_indicators_user_id ON typing_indicators(user_id);
CREATE INDEX IF NOT EXISTS idx_typing_indicators_is_typing ON typing_indicators(is_typing);

-- Unread message counts (cached for performance)
CREATE TABLE IF NOT EXISTS unread_counts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    count INT DEFAULT 0 CHECK (count >= 0),
    last_message_id BIGINT NULL REFERENCES messages(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, conversation_id)
);

CREATE INDEX IF NOT EXISTS idx_unread_counts_user_id ON unread_counts(user_id);
CREATE INDEX IF NOT EXISTS idx_unread_counts_conversation_id ON unread_counts(conversation_id);

-- Triggers for automatic updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for automatic unread count updates
CREATE OR REPLACE FUNCTION after_message_insert()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO unread_counts (user_id, conversation_id, count, last_message_id)
    SELECT cm.user_id, NEW.conversation_id, 1, NEW.id
    FROM conversation_members cm
    WHERE cm.conversation_id = NEW.conversation_id
      AND cm.user_id != NEW.sender_id
      AND cm.left_at IS NULL
    ON CONFLICT (user_id, conversation_id) DO UPDATE SET
        count = unread_counts.count + 1,
        last_message_id = NEW.id,
        updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_after_message_insert
    AFTER INSERT ON messages
    FOR EACH ROW EXECUTE FUNCTION after_message_insert();

CREATE OR REPLACE FUNCTION after_message_status_seen()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'seen' AND OLD.status != 'seen' THEN
        UPDATE unread_counts uc
        SET count = GREATEST(0, uc.count - 1),
            updated_at = CURRENT_TIMESTAMP
        FROM messages m
        WHERE m.id = NEW.message_id
          AND uc.user_id = NEW.user_id
          AND uc.conversation_id = m.conversation_id
          AND uc.count > 0;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_after_message_status_seen
    AFTER UPDATE ON message_status
    FOR EACH ROW EXECUTE FUNCTION after_message_status_seen();

-- Views for common queries
CREATE OR REPLACE VIEW conversation_list_view AS
SELECT
    c.id AS conversation_id,
    c.conversation_type,
    c.title,
    c.avatar_url,
    c.updated_at AS conversation_updated_at,
    cm.user_id AS current_user_id,
    m.id AS last_message_id,
    m.content AS last_message_content,
    m.message_type AS last_message_type,
    m.sender_id AS last_message_sender_id,
    m.created_at AS last_message_created_at,
    m.delivered_at AS last_message_delivered_at,
    m.seen_at AS last_message_seen_at,
    u.username AS last_message_sender_username,
    u.avatar_url AS last_message_sender_avatar,
    COALESCE(uc.count, 0) AS unread_count,
    CASE
        WHEN c.conversation_type = 'private' THEN
            (SELECT u2.username FROM conversation_members cm2
             JOIN users u2 ON u2.id = cm2.user_id
             WHERE cm2.conversation_id = c.id AND cm2.user_id != cm.user_id AND cm2.left_at IS NULL
             LIMIT 1)
        ELSE c.title
    END AS display_name,
    CASE
        WHEN c.conversation_type = 'private' THEN
            (SELECT u2.avatar_url FROM conversation_members cm2
             JOIN users u2 ON u2.id = cm2.user_id
             WHERE cm2.conversation_id = c.id AND cm2.user_id != cm.user_id AND cm2.left_at IS NULL
             LIMIT 1)
        ELSE c.avatar_url
    END AS display_avatar
FROM conversations c
JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.left_at IS NULL
LEFT JOIN messages m ON m.id = (
    SELECT id FROM messages
    WHERE conversation_id = c.id AND deleted_at IS NULL
    ORDER BY created_at DESC LIMIT 1
)
LEFT JOIN users u ON u.id = m.sender_id
LEFT JOIN unread_counts uc ON uc.user_id = cm.user_id AND uc.conversation_id = c.id;

CREATE OR REPLACE VIEW message_with_sender_view AS
SELECT
    m.id,
    m.conversation_id,
    m.sender_id,
    m.message_type,
    m.content,
    m.media_url,
    m.media_thumbnail,
    m.media_size,
    m.media_duration,
    m.reply_to_message_id,
    m.is_edited,
    m.edited_at,
    m.deleted_at,
    m.delivered_at,
    m.seen_at,
    m.created_at,
    m.updated_at,
    u.username AS sender_username,
    u.avatar_url AS sender_avatar,
    u.display_name AS sender_display_name
FROM messages m
JOIN users u ON u.id = m.sender_id
WHERE m.deleted_at IS NULL;

-- Additional indexes for performance
CREATE INDEX IF NOT EXISTS idx_conversation_members_user_active ON conversation_members(user_id, left_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active ON user_sessions(user_id, is_active);