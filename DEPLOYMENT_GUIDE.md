# Deployment Guide: Vercel (Frontend) + Railway (Backend)

## Architecture for Production

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Users         │────▶│  Vercel          │────▶│  Railway        │
│   (Browsers)    │     │  Next.js         │     │  Express +      │
│                 │     │  Frontend        │     │  Socket.IO      │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                                                   ┌──────▼──────┐
                                                   │  Railway    │
                                                   │  MySQL      │
                                                   └─────────────┘
```

## Step 1: Deploy Backend to Railway

### Option A: Railway Dashboard (Recommended)

1. **Push to GitHub** (if not already):
   ```bash
   git add .
   git commit -m "Add messaging system"
   git push origin main
   ```

2. **Create Railway Project:**
   - Go to https://railway.app
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Set **Root Directory** to `server/`

3. **Add MySQL Database:**
   - In Railway dashboard, click "New" → "Database" → "MySQL"
   - Railway will provide connection variables automatically

4. **Configure Environment Variables:**
   ```
   MYSQL_HOST=<auto-provided-by-railway>
   MYSQL_PORT=3306
   MYSQL_USER=<auto-provided-by-railway>
   MYSQL_PASSWORD=<auto-provided-by-railway>
   MYSQL_DATABASE=social_media_messaging
   PORT=3001
   NODE_ENV=production
   JWT_SECRET=your-super-secret-production-key-min-32-chars
   JWT_EXPIRES_IN=7d
   SOCKET_CORS_ORIGIN=https://your-app.vercel.app
   FRONTEND_URL=https://your-app.vercel.app
   ```

5. **Deploy:**
   - Railway will auto-deploy on push to main
   - Get your backend URL: `https://your-app.up.railway.app`

### Option B: Railway CLI

```bash
# Install CLI
npm i -g @railway/cli

# Login
railway login

# Initialize in server directory
cd server
railway init

# Add MySQL
railway add mysql

# Set variables
railway variables set NODE_ENV=production
railway variables set JWT_SECRET=your-secret-key
railway variables set SOCKET_CORS_ORIGIN=https://your-app.vercel.app
railway variables set FRONTEND_URL=https://your-app.vercel.app

# Deploy
railway up
```

## Step 2: Run Database Migration on Railway

```bash
# Connect to Railway MySQL
railway connect mysql

# Or use the provided connection string
mysql -h <host> -P <port> -u <user> -p <database> < database/schema.sql
```

## Step 3: Deploy Frontend to Vercel

### Option A: Vercel Dashboard

1. **Import Project:**
   - Go to https://vercel.com/new
   - Import your GitHub repository
   - Set **Root Directory** to `app/` (or wherever package.json is)

2. **Configure Environment Variables:**
   ```
   NEXT_PUBLIC_SOCKET_URL=https://your-backend.up.railway.app
   NEXT_PUBLIC_EXPRESS_SERVER=https://your-backend.up.railway.app
   SOCKET_CORS_ORIGIN=https://your-app.vercel.app
   
   # Your existing Firebase/Supabase/Cloudinary vars...
   ```

3. **Deploy:**
   - Click Deploy
   - Get your frontend URL: `https://your-app.vercel.app`

### Option B: Vercel CLI

```bash
# Login
vercel login

# Deploy from app directory
cd /Users/yuvrajchaudhary/social\ media/app
vercel

# Set environment variables
vercel env add NEXT_PUBLIC_SOCKET_URL
vercel env add NEXT_PUBLIC_EXPRESS_SERVER
vercel env add SOCKET_CORS_ORIGIN
# ... add all other env vars

# Deploy to production
vercel --prod
```

## Step 4: Update CORS & Connect

1. **Update Railway Backend CORS:**
   - Set `SOCKET_CORS_ORIGIN` to your Vercel URL
   - Redeploy backend: `railway up`

2. **Verify Connection:**
   - Open your Vercel URL
   - Go to `/messages`
   - Check browser console for Socket.IO connection

## Step 5: Custom Domains (Optional)

### Vercel:
1. Project Settings → Domains
2. Add your domain
3. Configure DNS

### Railway:
1. Project Settings → Networking
2. Add custom domain
3. Configure DNS

## Environment Variables Checklist

### Backend (Railway)
- [ ] MYSQL_HOST
- [ ] MYSQL_PORT
- [ ] MYSQL_USER
- [ ] MYSQL_PASSWORD
- [ ] MYSQL_DATABASE
- [ ] PORT=3001
- [ ] NODE_ENV=production
- [ ] JWT_SECRET (32+ chars)
- [ ] JWT_EXPIRES_IN=7d
- [ ] SOCKET_CORS_ORIGIN=https://your-frontend.vercel.app
- [ ] FRONTEND_URL=https://your-frontend.vercel.app

### Frontend (Vercel)
- [ ] NEXT_PUBLIC_SOCKET_URL=https://your-backend.up.railway.app
- [ ] NEXT_PUBLIC_EXPRESS_SERVER=https://your-backend.up.railway.app
- [ ] SOCKET_CORS_ORIGIN=https://your-frontend.vercel.app
- [ ] All existing Firebase/Cloudinary/Supabase vars...

## Testing Production Deployment

1. **Test Socket.IO Connection:**
   ```bash
   curl https://your-backend.up.railway.app/health
   # Should return: {"status":"ok","timestamp":"..."}
   ```

2. **Test API Proxy:**
   ```bash
   curl https://your-frontend.vercel.app/api/messaging/conversations
   # Should return: {"error":"Access token required"}
   ```

3. **Test Real-time Messaging:**
   - Open two browser windows
   - Log in as different users
   - Send messages - should be instant

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Socket.IO fails to connect | Check `SOCKET_CORS_ORIGIN` matches Vercel URL exactly |
| CORS errors | Verify both `SOCKET_CORS_ORIGIN` and `FRONTEND_URL` |
| Messages not persisting | Check MySQL connection and schema on Railway |
| Auth fails | Ensure `JWT_SECRET` matches on both services |
| WebSocket disconnects | Railway free tier sleeps after 30min inactivity - upgrade or use cron job |

## Cost Estimates

| Service | Free Tier | Paid |
|---------|-----------|------|
| Vercel | 100GB bandwidth, unlimited personal | $20/mo Pro |
| Railway | $5 credit/mo (covers small MySQL + server) | $5-20/mo |
| **Total** | **~$0-5/mo** | **~$20-40/mo** |

## Alternative Backend Hosts

If Railway doesn't work, try:
- **Render.com** - Similar to Railway, good free tier
- **Fly.io** - Great for WebSockets, generous free tier
- **DigitalOcean App Platform** - $5/mo for basic
- **AWS Elastic Beanstalk / ECS** - More complex, scalable