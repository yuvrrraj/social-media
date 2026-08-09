# Railway deployment configuration
# Deploy the Express + Socket.IO server to Railway

# 1. Install Railway CLI: npm i -g @railway/cli
# 2. Login: railway login
# 3. Initialize: railway init
# 4. Link to project: railway link
# 5. Deploy: railway up

# Or use the Railway dashboard:
# 1. Go to https://railway.app
# 2. Create new project from GitHub repo
# 3. Select the server/ directory as root
# 4. Add MySQL database plugin
# 5. Set environment variables
# 6. Deploy

# Required Environment Variables for Railway:
# MYSQL_HOST=<railway-mysql-host>
# MYSQL_PORT=3306
# MYSQL_USER=<railway-mysql-user>
# MYSQL_PASSWORD=<railway-mysql-password>
# MYSQL_DATABASE=social_media_messaging
# PORT=3001
# NODE_ENV=production
# JWT_SECRET=<your-secret>
# JWT_EXPIRES_IN=7d
# SOCKET_CORS_ORIGIN=https://your-frontend.vercel.app
# FRONTEND_URL=https://your-frontend.vercel.app