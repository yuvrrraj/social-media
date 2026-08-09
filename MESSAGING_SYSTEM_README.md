# Real-Time Messaging System for Social Media Website

A complete, production-ready real-time messaging system built with **MySQL**, **Node.js/Express**, **Socket.IO**, and **React/Next.js**.

## 🏗️ Architecture Overview

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   User A    │────▶│   Frontend   │────▶│  Socket.IO  │
│  (Sender)   │     │   (React)    │     │   Client    │
└─────────────┘     └──────────────┘     └──────┬──────┘
                                                 │
                    ┌──────────────┐             │
                    │   MySQL      │◀────────────┤
                    │  (Storage)   │             │
                    └──────┬───────┘             │
                           │                     │
                    ┌──────▼───────┐             │
                    │  Express +   │─────────────┘
                    │  Socket.IO   │
                    │  (Backend)   │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │   User B     │
                    │  (Receiver)  │
                    └──────────────┘
```

## ✨ Features Implemented

### Core Messaging
- ✅ One-to-one private messaging
- ✅ Real-time message sending/receiving via Socket.IO
- ✅ Conversation/message history with pagination
- ✅ Message types: text, image, video, audio, file, system
- ✅ Reply to messages
- ✅ Edit/Delete messages
- ✅ Shared content previews (posts/reels)

### Real-Time Features
- ✅ Online/offline status with green indicator
- ✅ Typing indicators (with debouncing)
- ✅ Message sent status (✓)
- ✅ Message delivered status (✓✓)
- ✅ Message seen/read status (✓✓ blue)
- ✅ Message timestamps
- ✅ Unread message count badges
- ✅ Automatic scrolling to latest message
- ✅ No page refresh required

### Advanced Features
- ✅ Load older messages on scroll up (infinite scroll)
- ✅ Reconnection handling for network interruptions
- ✅ Optimistic UI updates for instant feedback
- ✅ Failed message retry mechanism
- ✅ Message reactions (emoji picker)
- ✅ Copy message to clipboard
- ✅ Context menu for message actions
- ✅ Push notifications for offline users

### Database Features
- ✅ Proper foreign keys and indexes
- ✅ Triggers for automatic unread count updates
- ✅ Views for common queries
- ✅ Message status tracking per recipient
- ✅ Session management for Socket.IO connections

## 📁 Project Structure

```
app/
├── database/
│   └── schema.sql              # MySQL database schema
├── server/                     # Express + Socket.IO backend
│   ├── config/
│   │   ├── database.ts         # MySQL connection pool
│   │   └── index.ts            # Configuration
│   ├── models/
│   │   ├── User.ts             # User model
│   │   ├── Conversation.ts     # Conversation model
│   │   ├── Message.ts          # Message model
│   │   ├── Session.ts          # Socket session model
│   │   └── TypingIndicator.ts  # Typing indicator model
│   ├── controllers/
│   │   ├── conversationController.ts
│   │   ├── messageController.ts
│   │   └── userController.ts
│   ├── routes/
│   │   └── api.ts              # REST API routes
│   ├── middleware/
│   │   └── auth.ts             # JWT authentication
│   ├── socket/
│   │   └── socketService.ts    # Socket.IO event handlers
│   ├── index.ts                # Server entry point
│   ├── tsconfig.json
│   └── .env.example
├── src/
│   ├── app/
│   │   ├── messages/
│   │   │   └── page.tsx        # Main messaging page
│   │   └── api/messaging/      # API proxy routes
│   ├── components/messaging/
│   │   ├── MessagingInterface.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── MessageInput.tsx
│   │   ├── ConversationList.tsx
│   │   ├── TypingIndicator.tsx
│   │   └── SharedContentPreview.tsx
│   ├── hooks/
│   │   ├── useSocket.ts        # Socket.IO client hook
│   │   └── useAuth.ts          # Authentication hook
│   └── lib/
│       └── constants.ts
├── start-messaging.sh          # Linux/macOS startup script
├── start-messaging.bat         # Windows startup script
└── .env.local                  # Environment variables
```

## 🗄️ Database Schema

### Tables

1. **users** - User profiles and presence
2. **conversations** - Conversation metadata
3. **conversation_members** - Many-to-many relationship
4. **messages** - Message content and metadata
5. **message_status** - Per-recipient delivery/read status
6. **user_sessions** - Socket.IO connection tracking
7. **typing_indicators** - Real-time typing state
8. **unread_counts** - Cached unread counts

### Key Indexes
- `messages(conversation_id, created_at DESC)` - Fast message loading
- `conversation_members(user_id, left_at)` - Active conversations
- `message_status(message_id, user_id)` - Status lookups
- `user_sessions(user_id, is_active)` - Online users

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MySQL 8.0+
- MySQL Workbench (optional, for DB management)

### Installation

1. **Clone and navigate to project:**
   ```bash
   cd /path/to/social-media/app
   ```

2. **Configure environment:**
   ```bash
   cp server/.env.example server/.env
   # Edit server/.env with your MySQL credentials
   ```

3. **Set up MySQL database:**
   ```bash
   # Option 1: Using startup script (auto-creates database)
   ./start-messaging.sh
   
   # Option 2: Manual setup
   mysql -u root -p < database/schema.sql
   ```

4. **Install dependencies:**
   ```bash
   npm install --legacy-peer-deps
   cd server && npm install && cd ..
   ```

5. **Build TypeScript server:**
   ```bash
   cd server && npx tsc && cd ..
   ```

### Running the Application

#### Development Mode (Both servers)
```bash
# Linux/macOS
./start-messaging.sh

# Windows
start-messaging.bat
```

#### Manual Start (Separate terminals)

**Terminal 1 - Express + Socket.IO Backend:**
```bash
cd server
npm run dev  # or: node dist/index.js
```

**Terminal 2 - Next.js Frontend:**
```bash
npm run dev
```

### Access Points
- **Frontend:** http://localhost:3000
- **Messages Page:** http://localhost:3000/messages
- **Backend API:** http://localhost:3001/api
- **Socket.IO:** ws://localhost:3001
- **Health Check:** http://localhost:3001/health

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MYSQL_HOST` | MySQL host | localhost |
| `MYSQL_PORT` | MySQL port | 3306 |
| `MYSQL_USER` | MySQL username | root |
| `MYSQL_PASSWORD` | MySQL password | (required) |
| `MYSQL_DATABASE` | Database name | social_media_messaging |
| `PORT` | Express server port | 3001 |
| `JWT_SECRET` | JWT signing secret | (required) |
| `JWT_EXPIRES_IN` | Token expiry | 7d |
| `SOCKET_CORS_ORIGIN` | Frontend URL for CORS | http://localhost:3000 |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO server URL | http://localhost:3001 |
| `NEXT_PUBLIC_EXPRESS_SERVER` | Express API URL | http://localhost:3001 |

## 📡 Socket.IO Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `join_conversation` | `{ conversationId }` | Join conversation room |
| `leave_conversation` | `{ conversationId }` | Leave conversation room |
| `send_message` | `{ conversationId, content, messageType?, mediaUrl?, replyToMessageId?, tempId? }` | Send new message |
| `typing_start` | `{ conversationId }` | Start typing indicator |
| `typing_stop` | `{ conversationId }` | Stop typing indicator |
| `mark_seen` | `{ conversationId, messageId? }` | Mark messages as seen |
| `mark_delivered` | `{ messageId }` | Mark message as delivered |
| `edit_message` | `{ messageId, content }` | Edit message |
| `delete_message` | `{ messageId }` | Delete message |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `new_message` | `{ message, tempId? }` | New message received |
| `message_delivered` | `{ messageId, userId }` | Message delivered to user |
| `message_seen` | `{ messageId, userId }` | Message seen by user |
| `conversation_seen` | `{ conversationId, userId }` | All messages seen |
| `message_edited` | `{ message }` | Message was edited |
| `message_deleted` | `{ messageId, conversationId }` | Message was deleted |
| `user_typing` | `{ conversationId, userId, username, isTyping }` | Typing indicator |
| `user_status_changed` | `{ userId, status }` | User online/offline |
| `user_joined_conversation` | `{ conversationId, userId, username }` | User joined |
| `notification` | `{ type, conversationId, message }` | Offline notification |

## 🔐 Authentication

The system uses **JWT tokens** for authentication:

1. User logs in via Firebase/Auth provider
2. Frontend calls `/api/messaging/users/sync` with Firebase UID
3. Backend creates/updates user in MySQL, returns JWT
4. JWT sent with all API requests and Socket.IO connection

### Token Format
```json
{
  "userId": 123,
  "firebaseUid": "firebase-uid-string"
}
```

## 🗃️ MySQL Workbench Setup

1. **Open MySQL Workbench**
2. **Create new connection:**
   - Hostname: `localhost`
   - Port: `3306`
   - Username: `root`
   - Password: *your password*
3. **Run schema:**
   - File → Run SQL Script
   - Select `database/schema.sql`
4. **Verify tables:**
   - Expand `social_media_messaging` schema
   - Check all 8 tables exist

## 🧪 Testing Two Users

### Option 1: Two Browser Windows
1. Open http://localhost:3000 in Chrome
2. Log in as User A
3. Open http://localhost:3000 in Incognito/Firefox
4. Log in as User B
5. Start messaging between them

### Option 2: Different Devices
1. Find your machine's IP: `ifconfig` (macOS/Linux) or `ipconfig` (Windows)
2. Update `.env.local`:
   ```
   NEXT_PUBLIC_SOCKET_URL=http://YOUR_IP:3001
   NEXT_PUBLIC_EXPRESS_SERVER=http://YOUR_IP:3001
   SOCKET_CORS_ORIGIN=http://YOUR_IP:3000
   ```
3. Access from another device on same network

### Test Checklist
- [ ] User A sends message → User B receives instantly
- [ ] User B sees message without refresh
- [ ] Message appears in MySQL `messages` table
- [ ] Sent ✓ → Delivered ✓✓ → Seen ✓✓ (blue)
- [ ] Typing indicator shows when typing
- [ ] Online status shows green dot
- [ ] Unread count updates correctly
- [ ] Scroll up loads older messages
- [ ] Reconnect works after network disconnect
- [ ] Edit/Delete works
- [ ] Reactions work

## 📊 Performance Optimization

### Database
- Connection pooling (20 connections)
- Proper indexes on all query paths
- Triggers for denormalized unread counts
- Pagination with `LIMIT` + cursor-based loading

### Socket.IO
- Persistent WebSocket connections
- Room-based broadcasting (per conversation)
- Automatic reconnection with exponential backoff
- Heartbeat (ping/pong) every 25 seconds

### Frontend
- Optimistic UI updates
- Virtualized message lists (ready for react-window)
- Memoized components
- IntersectionObserver for infinite scroll

## 🛡️ Security

- JWT token authentication
- Parameterized SQL queries (no injection)
- CORS restricted to frontend origin
- Input validation on all endpoints
- Rate limiting ready (add express-rate-limit)
- Message ownership verification

## 🚀 Production Deployment

### Backend
1. Set `NODE_ENV=production`
2. Use process manager (PM2):
   ```bash
   pm2 start dist/index.js --name messaging-server
   ```
3. Configure reverse proxy (Nginx):
   ```nginx
   location /socket.io/ {
       proxy_pass http://localhost:3001;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
   }
   ```

### Frontend
1. Build: `npm run build`
2. Start: `npm start`
3. Or deploy to Vercel/Netlify

### Database
- Use managed MySQL (AWS RDS, PlanetScale, etc.)
- Enable SSL connections
- Configure read replicas for scaling
- Set up automated backups

## 📝 API Reference

### Conversations
- `GET /api/conversations` - List user conversations
- `GET /api/conversations/:id` - Get conversation details
- `POST /api/conversations` - Create conversation
- `PUT /api/conversations/:id` - Update conversation
- `POST /api/conversations/:id/members` - Add member
- `DELETE /api/conversations/:id/members/:memberId` - Remove member
- `POST /api/conversations/:id/leave` - Leave conversation
- `GET /api/conversations/unread-count` - Total unread count

### Messages
- `GET /api/conversations/:conversationId/messages` - Get messages
- `POST /api/messages` - Send message (REST fallback)
- `GET /api/messages/:id` - Get message
- `PUT /api/messages/:id` - Edit message
- `DELETE /api/messages/:id` - Delete message
- `POST /api/conversations/:conversationId/seen` - Mark as seen
- `GET /api/messages/:id/status` - Get delivery status

### Users
- `POST /api/users/sync` - Sync Firebase user
- `GET /api/users/me` - Get current user
- `PUT /api/users/me` - Update profile
- `GET /api/users/:id` - Get user by ID
- `GET /api/users/search?q=query` - Search users

## 🐛 Troubleshooting

### Common Issues

**Socket.IO connection fails:**
- Check `NEXT_PUBLIC_SOCKET_URL` matches backend URL
- Verify CORS origin in server config
- Check firewall allows port 3001

**Messages not appearing:**
- Check MySQL connection
- Verify user is member of conversation
- Check browser console for errors

**Authentication errors:**
- Verify JWT_SECRET matches in frontend/backend
- Check token expiry
- Ensure `/api/users/sync` is called on login

**Database errors:**
- Run `mysql -u root -p < database/schema.sql` again
- Check MySQL user has CREATE/ALTER privileges
- Verify foreign key constraints

## 📄 License

MIT License - Feel free to use in your projects!

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Open Pull Request

---

**Built with ❤️ for real-time communication**