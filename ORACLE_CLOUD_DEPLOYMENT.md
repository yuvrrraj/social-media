# Oracle Cloud Free Tier Deployment Guide

## Why Oracle Cloud Free Tier?
- ✅ **Always Free** - No trial expiration
- ✅ **No credit card required** (in most regions)
- ✅ **4 ARM CPUs (Ampere A1)** + **24 GB RAM**
- ✅ **200 GB Block Storage**
- ✅ **No spin-down** - Runs 24/7
- ✅ **Full root access** - Run anything

---

## Step 1: Create Oracle Cloud Account

1. Go to: https://cloud.oracle.com/free
2. Sign up (use a real email - verification required)
3. Verify email and phone
4. **Select Home Region** - Choose closest to your users (can't change later)

---

## Step 2: Create VM Instance

1. **Dashboard** → **Create a VM instance**
2. **Name**: `social-media-messaging`
3. **Compartment**: root (default)
4. **Placement**: AD-1 (default)
5. **Image**: **Canonical Ubuntu 22.04** (ARM)
6. **Shape**: **Ampere (ARM)** → **VM.Standard.A1.Flex**
   - **OCPUs**: 4 (max free)
   - **Memory**: 24 GB (max free)
7. **Networking**: 
   - Create new VCN (or use existing)
   - **Public IPv4**: Yes
8. **SSH Keys**: 
   - Paste your public key (`~/.ssh/id_ed25519.pub`)
   - Or generate: `ssh-keygen -t ed25519`
9. **Boot Volume**: 50 GB (free tier includes 200 GB total)
10. **Create**

---

## Step 3: Configure Security Lists (Firewall)

**Critical**: Oracle Cloud blocks all ports by default!

1. Go to **VCN** → **Security Lists** → **Default Security List**
2. **Add Ingress Rules**:

| Stateless | Source | IP Protocol | Source Port | Destination Port | Description |
|-----------|--------|-------------|-------------|------------------|-------------|
| ✅ | 0.0.0.0/0 | TCP | All | 22 | SSH |
| ✅ | 0.0.0.0/0 | TCP | All | 80 | HTTP |
| ✅ | 0.0.0.0/0 | TCP | All | 443 | HTTPS |
| ✅ | 0.0.0.0/0 | TCP | All | 3001 | Messaging API |

3. **Save**

---

## Step 4: SSH into Your VM

```bash
# Get public IP from Oracle Console
ssh -i ~/.ssh/id_ed25519 ubuntu@YOUR_PUBLIC_IP
```

---

## Step 5: Deploy Application

### Option A: Automated Script (Recommended)

```bash
# Download and run deployment script
curl -fsSL https://raw.githubusercontent.com/yuvrrraj/social-media/main/deploy-oracle.sh | bash

# OR copy the script to VM and run:
scp deploy-oracle.sh ubuntu@YOUR_IP:~/
ssh ubuntu@YOUR_IP 'chmod +x deploy-oracle.sh && sudo ./deploy-oracle.sh'
```

### Option B: Manual Steps

```bash
# 1. Update system
sudo apt update && sudo apt upgrade -y

# 2. Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# 3. Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 4. Clone repo
cd /opt
sudo git clone https://github.com/yuvrrraj/social-media.git social-media-messaging
sudo chown -R $USER:$USER social-media-messaging
cd social-media-messaging

# 5. Configure environment
cp .env.example .env
# EDIT .env with your values!
nano .env

# 6. Build and start
docker-compose build --no-cache
docker-compose up -d

# 7. Run database migration (use external PostgreSQL)
docker-compose exec -T app psql $DATABASE_URL < database/schema_postgres.sql
```

---

## Step 6: Database Options

### Option 1: Oracle Autonomous Database (Free)
1. **Oracle Console** → **Autonomous Database** → **Create**
2. **Free Tier**: Always Free
3. **Database Type**: Transaction Processing
4. **Connection**: Use wallet or TLS
5. Get connection string for `DATABASE_URL`

### Option 2: External PostgreSQL (Recommended)
- **Neon** (Free): https://neon.tech
- **Supabase** (Free): https://supabase.com
- **Railway** (Free tier): https://railway.app
- **Render** (Free tier): https://render.com

### Option 3: Self-hosted on Same VM
Uncomment `db` service in `docker-compose.yml` and use:
```
DATABASE_URL=postgresql://messaging_user:secure_password@db:5432/social_media_messaging
```

---

## Step 7: Configure Environment Variables

Edit `/opt/social-media-messaging/.env`:

```env
# Database (REQUIRED)
DATABASE_URL=postgresql://user:pass@host:5432/db?sslmode=require

# Security - GENERATE A REAL SECRET!
JWT_SECRET=your-32-character-minimum-secret-key-here

# Frontend
SOCKET_CORS_ORIGIN=https://aurayc.vercel.app
FRONTEND_URL=https://aurayc.vercel.app

# Server
PORT=3001
NODE_ENV=production
```

**Generate JWT secret:**
```bash
openssl rand -base64 32
```

---

## Step 8: Update Vercel with Oracle VM URL

```bash
# Get your VM public IP
vercel env add NEXT_PUBLIC_SOCKET_URL production
# Enter: http://YOUR_VM_PUBLIC_IP:3001

vercel env add NEXT_PUBLIC_EXPRESS_SERVER production
# Enter: http://YOUR_VM_PUBLIC_IP:3001

vercel --prod
```

---

## Step 9: (Optional) Set Up HTTPS with Nginx + Let's Encrypt

```bash
# Install Nginx + Certbot
sudo apt install -y nginx certbot python3-certbot-nginx

# Configure Nginx
sudo tee /etc/nginx/sites-available/messaging << 'EOF'
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/messaging /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl restart nginx

# Get SSL certificate
sudo certbot --nginx -d your-domain.com

# Update Vercel with https://your-domain.com
```

---

## Step 10: Monitor & Maintain

```bash
# Check logs
docker-compose logs -f

# Check health
curl http://localhost:3001/health

# Restart
docker-compose restart

# Update
cd /opt/social-media-messaging
git pull
docker-compose build --no-cache
docker-compose up -d

# Systemd service (if set up via script)
sudo systemctl status social-media-messaging
sudo systemctl restart social-media-messaging
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Can't connect to port 3001 | Check Oracle Security Lists + VM firewall (`sudo ufw status`) |
| Database connection failed | Verify `DATABASE_URL`, check SSL mode, test with `psql` |
| WebSocket disconnects | Check Nginx proxy config for WebSocket upgrade headers |
| Out of memory | Reduce Docker memory limit or upgrade VM shape |
| ARM compatibility | All images are multi-arch (amd64/arm64) |

---

## Cost: $0/Month Forever

| Resource | Free Tier Limit |
|----------|-----------------|
| Compute (ARM) | 4 OCPUs, 24 GB RAM |
| Block Storage | 200 GB |
| Object Storage | 10 GB |
| Network | 10 TB/month |
| Autonomous DB | 2 databases, 20 GB each |

---

## Your Deployment URLs

- **API**: `http://YOUR_VM_IP:3001`
- **Health**: `http://YOUR_VM_IP:3001/health`
- **Socket.IO**: `ws://YOUR_VM_IP:3001`
- **Frontend**: `https://aurayc.vercel.app`

---

## Security Checklist

- [ ] Strong JWT secret (32+ chars)
- [ ] Database SSL enabled
- [ ] Oracle Security Lists configured
- [ ] VM firewall (ufw) enabled
- [ ] SSH key-only login (disable password)
- [ ] Regular updates: `apt update && apt upgrade`
- [ ] Monitoring: `htop`, `docker stats`