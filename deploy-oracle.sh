#!/bin/bash
# Oracle Cloud Free Tier Deployment Script
# Run this on your Oracle Cloud VM after setup

set -e

echo "🚀 Deploying Social Media Messaging to Oracle Cloud Free Tier"

# Configuration
APP_NAME="social-media-messaging"
APP_DIR="/opt/$APP_NAME"
DOCKER_IMAGE="$APP_NAME:latest"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[WARN] $1${NC}"
}

error() {
    echo -e "${RED}[ERROR] $1${NC}"
    exit 1
}

# Check if running as root (for systemd setup)
if [[ $EUID -eq 0 ]]; then
    warn "Running as root - will set up systemd service"
    SETUP_SYSTEMD=true
else
    SETUP_SYSTEMD=false
fi

# 1. Install Docker if not present
if ! command -v docker &> /dev/null; then
    log "Installing Docker..."
    curl -fsSL https://get.docker.com | sh
    if [[ "$SETUP_SYSTEMD" == "true" ]]; then
        usermod -aG docker $SUDO_USER
    fi
fi

# 2. Install Docker Compose if not present
if ! command -v docker-compose &> /dev/null; then
    log "Installing Docker Compose..."
    curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    chmod +x /usr/local/bin/docker-compose
fi

# 3. Create app directory
log "Creating app directory: $APP_DIR"
mkdir -p $APP_DIR
cd $APP_DIR

# 4. Clone repository (or copy files)
if [ ! -d ".git" ]; then
    log "Cloning repository..."
    git clone https://github.com/yuvrrraj/social-media.git .
else
    log "Updating repository..."
    git pull
fi

# 5. Create environment file
log "Creating environment file..."
cat > .env << EOF
# Database - Use Oracle Cloud Autonomous Database or external PostgreSQL
DATABASE_URL=postgresql://user:password@host:5432/social_media_messaging

# Security - CHANGE THIS!
JWT_SECRET=your-super-secret-production-key-min-32-characters-here

# Frontend URL
SOCKET_CORS_ORIGIN=https://aurayc.vercel.app
FRONTEND_URL=https://aurayc.vercel.app

# Server
PORT=3001
NODE_ENV=production
EOF

warn "IMPORTANT: Edit $APP_DIR/.env with your actual database URL and JWT secret!"

# 6. Build and start
log "Building Docker image..."
docker-compose build --no-cache

log "Starting services..."
docker-compose up -d

# 7. Wait for health check
log "Waiting for health check..."
sleep 10
for i in {1..30}; do
    if curl -s http://localhost:3001/health > /dev/null; then
        log "✅ Health check passed!"
        break
    fi
    if [ $i -eq 30 ]; then
        error "Health check failed after 5 minutes"
    fi
    sleep 10
done

# 8. Set up systemd service (if root)
if [[ "$SETUP_SYSTEMD" == "true" ]]; then
    log "Setting up systemd service..."
    cat > /etc/systemd/system/$APP_NAME.service << EOF
[Unit]
Description=Social Media Messaging Server
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$APP_DIR
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
EOF

    systemctl daemon-reload
    systemctl enable $APP_NAME
    log "Systemd service created and enabled"
fi

# 9. Configure firewall (Oracle Cloud uses iptables/firewalld)
if command -v firewall-cmd &> /dev/null; then
    log "Configuring firewall..."
    firewall-cmd --permanent --add-port=3001/tcp
    firewall-cmd --reload
elif command -v ufw &> /dev/null; then
    log "Configuring UFW..."
    ufw allow 3001/tcp
fi

# 10. Show status
log "Deployment complete!"
echo ""
echo "📋 Next steps:"
echo "1. Edit $APP_DIR/.env with your database URL and JWT secret"
echo "2. Run database migration:"
echo "   docker-compose exec -T app psql \$DATABASE_URL < database/schema_postgres.sql"
echo "3. Restart: docker-compose restart"
echo "4. Check logs: docker-compose logs -f"
echo ""
echo "🌐 Your server will be at: http://YOUR_VM_PUBLIC_IP:3001"
echo "🔒 Don't forget to open port 3001 in Oracle Cloud Security Lists!"