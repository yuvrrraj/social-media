-- MySQL Database Schema for Real-Time Messaging System
-- Run this in MySQL Workbench or via command line: mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS social_media_messaging
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE social_media_messaging;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    firebase_uid VARCHAR(128) NOT NULL UNIQUE,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    avatar_url VARCHAR(500),
    bio TEXT,
    online_status ENUM('online', 'offline', 'away') DEFAULT 'offline',
    last_seen TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_firebase_uid (firebase_uid),
    UNIQUE KEY uk_username (username),
    UNIQUE KEY uk_email (email),
    INDEX idx_online_status (online_status),
    INDEX idx_last_seen (last_seen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_type ENUM('private', 'group') DEFAULT 'private',
    title VARCHAR(255) NULL,
    avatar_url VARCHAR(500) NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_created_by (created_by),
    INDEX idx_updated_at (updated_at),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Conversation members table
CREATE TABLE IF NOT EXISTS conversation_members (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    role ENUM('member', 'admin', 'owner') DEFAULT 'member',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP NULL DEFAULT NULL,
    muted_until TIMESTAMP NULL DEFAULT NULL,
    last_read_message_id BIGINT UNSIGNED NULL DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_conversation_user (conversation_id, user_id),
    INDEX idx_conversation_id (conversation_id),
    INDEX idx_user_id (user_id),
    INDEX idx_last_read_message_id (last_read_message_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT UNSIGNED NOT NULL,
    sender_id BIGINT UNSIGNED NOT NULL,
    message_type ENUM('text', 'image', 'video', 'audio', 'file', 'system') DEFAULT 'text',
    content TEXT NOT NULL,
    media_url VARCHAR(500) NULL,
    media_thumbnail VARCHAR(500) NULL,
    media_size BIGINT UNSIGNED NULL,
    media_duration INT UNSIGNED NULL,
    reply_to_message_id BIGINT UNSIGNED NULL DEFAULT NULL,
    is_edited BOOLEAN DEFAULT FALSE,
    edited_at TIMESTAMP NULL DEFAULT NULL,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    delivered_at TIMESTAMP NULL DEFAULT NULL,
    seen_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_conversation_id (conversation_id),
    INDEX idx_sender_id (sender_id),
    INDEX idx_created_at (created_at),
    INDEX idx_delivered_at (delivered_at),
    INDEX idx_seen_at (seen_at),
    INDEX idx_reply_to (reply_to_message_id),
    INDEX idx_conversation_created (conversation_id, created_at DESC),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reply_to_message_id) REFERENCES messages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Message status tracking (for delivered/seen receipts per user)
CREATE TABLE IF NOT EXISTS message_status (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    message_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    status ENUM('sent', 'delivered', 'seen') DEFAULT 'sent',
    status_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_message_user (message_id, user_id),
    INDEX idx_message_id (message_id),
    INDEX idx_user_id (user_id),
    INDEX idx_status (status),
    FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User sessions (for Socket.IO connection tracking)
CREATE TABLE IF NOT EXISTS user_sessions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    socket_id VARCHAR(128) NOT NULL,
    device_info JSON NULL,
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    connected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    disconnected_at TIMESTAMP NULL DEFAULT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    PRIMARY KEY (id),
    UNIQUE KEY uk_socket_id (socket_id),
    INDEX idx_user_id (user_id),
    INDEX idx_is_active (is_active),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Typing indicators
CREATE TABLE IF NOT EXISTS typing_indicators (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    is_typing BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_conversation_user (conversation_id, user_id),
    INDEX idx_conversation_id (conversation_id),
    INDEX idx_user_id (user_id),
    INDEX idx_is_typing (is_typing),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Unread message counts (cached for performance)
CREATE TABLE IF NOT EXISTS unread_counts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    conversation_id BIGINT UNSIGNED NOT NULL,
    count INT UNSIGNED DEFAULT 0,
    last_message_id BIGINT UNSIGNED NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_conversation (user_id, conversation_id),
    INDEX idx_user_id (user_id),
    INDEX idx_conversation_id (conversation_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Triggers for automatic unread count updates
DELIMITER $$

CREATE TRIGGER after_message_insert
AFTER INSERT ON messages
FOR EACH ROW
BEGIN
    -- Update unread counts for all conversation members except sender
    INSERT INTO unread_counts (user_id, conversation_id, count, last_message_id)
    SELECT cm.user_id, NEW.conversation_id, 1, NEW.id
    FROM conversation_members cm
    WHERE cm.conversation_id = NEW.conversation_id
      AND cm.user_id != NEW.sender_id
      AND cm.left_at IS NULL
    ON DUPLICATE KEY UPDATE
        count = count + 1,
        last_message_id = NEW.id,
        updated_at = CURRENT_TIMESTAMP;
END$$

CREATE TRIGGER after_message_status_seen
AFTER UPDATE ON message_status
FOR EACH ROW
BEGIN
    IF NEW.status = 'seen' AND OLD.status != 'seen' THEN
        UPDATE unread_counts uc
        JOIN messages m ON m.id = NEW.message_id
        SET uc.count = GREATEST(0, uc.count - 1),
            uc.updated_at = CURRENT_TIMESTAMP
        WHERE uc.user_id = NEW.user_id
          AND uc.conversation_id = m.conversation_id
          AND uc.count > 0;
    END IF;
END$$

DELIMITER ;

-- Views for common queries

-- Conversation list with last message and unread count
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
    uc.count AS unread_count,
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

-- Message with sender info view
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

-- Indexes for performance optimization
CREATE INDEX idx_messages_conversation_created_desc ON messages (conversation_id, created_at DESC);
CREATE INDEX idx_message_status_user_status ON message_status (user_id, status);
CREATE INDEX idx_conversation_members_user_active ON conversation_members (user_id, left_at);
CREATE INDEX idx_user_sessions_user_active ON user_sessions (user_id, is_active);