# Deployment Guide

This guide covers deploying the Tic-Tac-Toe multiplayer game to various cloud providers.

## Quick Start with Docker Compose (Local/Production)

The easiest way to deploy is using Docker Compose on a VPS:

```bash
# On your server
mkdir tictactoe && cd tictactoe
git clone <your-repo> .
docker-compose up -d
```

## Cloud Provider Options

### 1. DigitalOcean (Easiest)

**Step 1: Create Droplet**
1. Sign up at digitalocean.com
2. Create Droplet with Docker image (Marketplace)
3. Choose Basic plan ($6-12/month)
4. Select datacenter region closest to players

**Step 2: Deploy**
```bash
# SSH into your droplet
ssh root@your-droplet-ip

# Install git if needed
apt-get update && apt-get install -y git

# Clone and deploy
git clone <your-repo> tictactoe
cd tictactoe
docker-compose up -d
```

**Step 3: Configure Firewall**
```bash
# Allow required ports
ufw allow 7350/tcp
ufw allow 7351/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

**Step 4: Domain Setup (Optional)**
```bash
# Install Nginx
apt-get install -y nginx

# Create reverse proxy config
cat > /etc/nginx/sites-available/tictactoe << 'EOF'
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

ln -s /etc/nginx/sites-available/tictactoe /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx
```

### 2. AWS ECS with Fargate

**Step 1: Push Images to ECR**
```bash
# Login to ECR
aws ecr get-login-password | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com

# Build and push Nakama (customize with your modules)
docker build -t nakama-tictactoe ./backend
aws ecr create-repository --repository-name nakama-tictactoe
docker tag nakama-tictactoe:latest <account-id>.dkr.ecr.<region>.amazonaws.com/nakama-tictactoe:latest
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/nakama-tictactoe:latest

# Build and push Frontend
cd frontend && docker build -t tictactoe-frontend .
aws ecr create-repository --repository-name tictactoe-frontend
docker tag tictactoe-frontend:latest <account-id>.dkr.ecr.<region>.amazonaws.com/tictactoe-frontend:latest
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/tictactoe-frontend:latest
```

**Step 2: Create ECS Cluster**
- Use AWS Console or CLI to create ECS cluster
- Use Fargate for serverless container management
- Create task definitions for Nakama and Frontend

**Step 3: Configure Service**
- Create Application Load Balancer
- Configure target groups for ports 7350, 7351, 3000
- Deploy services

### 3. Google Cloud Run + GKE

**Step 1: Frontend on Cloud Run**
```bash
cd frontend

# Build container
gcloud builds submit --tag gcr.io/PROJECT_ID/tictactoe-frontend

# Deploy to Cloud Run
gcloud run deploy tictactoe-frontend \
  --image gcr.io/PROJECT_ID/tictactoe-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

**Step 2: Nakama on GKE**
```bash
# Create cluster
gcloud container clusters create nakama-cluster \
  --num-nodes=3 \
  --zone=us-central1-a

# Get credentials
gcloud container clusters get-credentials nakama-cluster --zone=us-central1-a

# Deploy Nakama and CockroachDB using Helm or kubectl
kubectl apply -f k8s/
```

### 4. Azure Container Instances

```bash
# Create resource group
az group create --name tictactoe-rg --location eastus

# Deploy Nakama
az container create \
  --resource-group tictactoe-rg \
  --name nakama \
  --image heroiclabs/nakama:3.21.1 \
  --ports 7350 7351 \
  --ip-address Public

# Deploy Frontend
az container create \
  --resource-group tictactoe-rg \
  --name tictactoe-frontend \
  --image <your-registry>/tictactoe-frontend \
  --ports 3000 \
  --ip-address Public
```

## Production Considerations

### 1. SSL/TLS Certificates

**Let's Encrypt with Certbot:**
```bash
# Install Certbot
apt-get install -y certbot python3-certbot-nginx

# Obtain certificate
certbot --nginx -d your-domain.com

# Auto-renewal
certbot renew --dry-run
```

### 2. Database Persistence

For production, use managed database or persistent volumes:

```yaml
# docker-compose.yml modification for persistent storage
volumes:
  cockroach-data:
    driver: local
```

### 3. Monitoring

**Prometheus + Grafana:**
```yaml
# Add to docker-compose.yml
  prometheus:
    image: prom/prometheus
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"

  grafana:
    image: grafana/grafana
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
```

### 4. Backup Strategy

**Database Backup:**
```bash
# Backup CockroachDB
docker exec cockroachdb cockroach sql --insecure -e "BACKUP TO 's3://your-bucket/backups/backup_$(date +%Y%m%d)'"

# Or use automated backups
```

### 5. Scaling Considerations

**Horizontal Scaling:**
- Deploy multiple Nakama instances behind a load balancer
- Use Redis for session sharing (optional)
- CockroachDB is already distributed

**Vertical Scaling:**
- Increase container resources (CPU/memory)
- Use larger instance types

## Environment Variables

### Frontend
```
VITE_NAKAMA_HOST=your-server.com
VITE_NAKAMA_PORT=7350
VITE_NAKAMA_KEY=defaultkey
VITE_NAKAMA_SSL=true
```

### Backend (Nakama)
```
NAKAMA_DATABASE_ADDRESS=root@cockroachdb:26257
NAKAMA_SESSION_TOKEN_EXPIRY=7200
NAKAMA_CONSOLE_USERNAME=admin
NAKAMA_CONSOLE_PASSWORD=your-secure-password
```

## Cost Estimates

| Provider | Setup | Monthly Cost |
|----------|-------|--------------|
| DigitalOcean Droplet | 1x 2GB RAM | $12-24 |
| AWS ECS Fargate | 2 vCPU, 4GB RAM | $30-50 |
| Google Cloud Run | Pay per request | $10-30 |
| Azure Container Instances | 1 container | $20-40 |

## Troubleshooting Deployment

### Container won't start
```bash
# Check logs
docker-compose logs nakama

# Check port conflicts
netstat -tlnp | grep 7350

# Restart services
docker-compose restart
```

### Connection issues
```bash
# Test Nakama health
curl http://your-server:7350/

# Check firewall
sudo ufw status
```

### Performance issues
```bash
# Monitor resources
docker stats

# Check database performance
docker exec cockroachdb cockroach sql --insecure -e "SHOW QUERIES;"
```
