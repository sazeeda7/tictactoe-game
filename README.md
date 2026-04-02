# Multiplayer Tic-Tac-Toe with Nakama Backend

A production-ready, multiplayer Tic-Tac-Toe game with server-authoritative architecture using Nakama as the backend infrastructure.

## Features

### Core Gameplay
- **Real-time multiplayer** - Play against friends or random opponents
- **Server-authoritative game logic** - All moves validated on the server to prevent cheating
- **Private matches** - Create and share match codes for private games
- **Quick play** - Automatic matchmaking with random players
- **Turn timer** - 30-second turn limit with automatic forfeit

### Bonus Features
- **Leaderboard system** - Global rankings with wins/losses/draws tracking
- **Player statistics** - Persistent player performance data
- **Match history** - Track your game history and statistics
- **Responsive UI** - Optimized for both desktop and mobile devices

## Tech Stack

### Frontend
- **React 18** - Modern UI library with hooks
- **TypeScript** - Type-safe development
- **Vite** - Fast development and building
- **Zustand** - Lightweight state management
- **Nakama JavaScript SDK** - Real-time multiplayer client

### Backend
- **Nakama 3.21.1** - Scalable game server
- **CockroachDB** - Distributed SQL database
- **Lua** - Server-side game logic scripting
- **Docker** - Containerized deployment

## Project Structure

```
tictactoe-nakama/
├── backend/
│   └── modules/
│       ├── tictactoe_match.lua     # Match handler (game logic)
│       ├── matchmaker_rpc.lua    # RPC functions (matchmaking, leaderboard)
│       └── matchmaker_hooks.lua  # Matchmaker lifecycle hooks
├── frontend/
│   ├── src/
│   │   ├── components/            # React components
│   │   │   ├── LoginScreen.tsx
│   │   │   ├── MenuScreen.tsx
│   │   │   ├── MatchmakingScreen.tsx
│   │   │   ├── GameBoard.tsx
│   │   │   ├── Leaderboard.tsx
│   │   │   └── PrivateMatch.tsx
│   │   ├── store.ts               # Zustand state management
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── docker-compose.yml             # Docker orchestration
└── README.md
```

## Setup and Installation

### Prerequisites
- Docker Desktop (Windows/Mac/Linux)
- Node.js 18+ and npm
- Git

### Step 1: Clone and Start Backend

```bash
# Clone the repository (or use your existing directory)
cd tictactoe-nakama

# Start Nakama and CockroachDB
docker-compose up -d

# Wait for services to initialize (about 30 seconds)
```

The Nakama server will be available at:
- **Client API**: http://localhost:7350
- **Console**: http://localhost:7351 (admin/password)

### Step 2: Install and Run Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will be available at: http://localhost:3000

## How to Play

1. **Login**: Enter a nickname to start playing
2. **Choose Game Mode**:
   - **Quick Play**: Get matched with a random opponent
   - **Private Match**: Create a match code to share with a friend
   - **Leaderboard**: View rankings and your statistics
3. **Make Moves**: Click on empty cells to place your symbol (X or O)
4. **Win the Game**: Get three in a row horizontally, vertically, or diagonally
5. **Rematch**: Play again after the game ends

## Architecture and Design Decisions

### Server-Authoritative Architecture

All game logic runs on the Nakama server to ensure fair play:
- Move validation happens server-side
- Game state is maintained by the match handler
- Clients only send intents (moves), server validates and broadcasts results
- Prevents client-side cheating or state manipulation

### Real-time Communication

- **WebSocket-based**: Low-latency bidirectional communication
- **Op-code system**: Different message types for different game events
- **Binary payload**: Efficient data transfer using MessagePack

### Matchmaker System

- **Ticket-based**: Players get a matchmaking ticket while waiting
- **Automatic matching**: Server pairs players automatically
- **Graceful handling**: Properly handles disconnections and rejoins

### Data Persistence

- **Storage Objects**: Player stats stored in Nakama's storage system
- **ACID compliance**: CockroachDB ensures data integrity
- **Scalable**: Supports millions of concurrent players

## Deployment

### Local Development

Use Docker Compose for local development:

```bash
docker-compose up -d
```

### Cloud Deployment

#### Option 1: DigitalOcean (Recommended)

1. Create a Droplet with Docker pre-installed
2. Clone the repository
3. Run `docker-compose up -d`
4. Configure firewall to allow ports 7350, 7351, 3000

#### Option 2: AWS ECS/Fargate

1. Build Docker images for frontend and backend
2. Push to Amazon ECR
3. Create ECS task definitions
4. Deploy to Fargate

#### Option 3: Google Cloud Run

1. Containerize the frontend: `docker build -t tictactoe-frontend ./frontend`
2. Push to Google Container Registry
3. Deploy to Cloud Run
4. For Nakama, use Google Kubernetes Engine (GKE)

### Frontend Deployment

Build for production:

```bash
cd frontend
npm run build
```

Deploy the `dist` folder to any static hosting:
- Netlify
- Vercel
- GitHub Pages
- AWS S3 + CloudFront

### Environment Configuration

Create `.env` files for different environments:

```bash
# Production frontend .env
VITE_NAKAMA_HOST=your-server-ip
VITE_NAKAMA_PORT=7350
VITE_NAKAMA_KEY=defaultkey
```

## API/Server Configuration

### Nakama Server Settings

Key configuration in `docker-compose.yml`:

```yaml
--session.token_expiry_sec 7200        # 2-hour session tokens
--matchmaker.max_tickets 1000          # Max concurrent matchmaking
--matchmaker.interval 5                # Matchmaking check interval (seconds)
--socket.max_message_size_bytes 4096   # Max WebSocket message size
```

### RPC Functions

Available remote procedure calls:

| RPC | Description |
|-----|-------------|
| `find_match` | Start matchmaking for a random opponent |
| `cancel_matchmaking` | Cancel active matchmaking ticket |
| `get_leaderboard` | Fetch global rankings |
| `get_player_stats` | Get current player's statistics |
| `create_private_match` | Create a private match with shareable code |
| `join_match_by_id` | Join a private match using code |

### Op Codes

Match data message types:

| Op Code | Description |
|---------|-------------|
| 1 | Player move |
| 2 | Game start |
| 3 | Game end |
| 4 | Turn change |
| 5 | Rematch request |

## Testing Multiplayer Functionality

### Single Browser (Quick Test)

1. Open the game in two different browsers or incognito windows
2. Log in with different nicknames
3. One player creates a private match
4. The other joins with the match code
5. Play the game

### Multiple Devices

1. Deploy to a cloud server or use ngrok for local tunneling
2. Access the game from multiple devices
3. Test the full multiplayer flow

### Test Scenarios

1. **Win condition**: Get three in a row
2. **Draw condition**: Fill board without winner
3. **Timeout**: Wait for turn timer to expire
4. **Disconnection**: Close browser mid-game
5. **Rematch**: Play again after game ends

## Troubleshooting

### Common Issues

**Backend won't start**
- Check Docker Desktop is running
- Ensure ports 7350, 7351, 26257, 8080 are available
- Check logs: `docker-compose logs nakama`

**Frontend can't connect**
- Verify Nakama is running: `docker-compose ps`
- Check firewall settings
- Verify correct server address in UI

**Matchmaking stuck**
- Need 2 players to start a match
- Check matchmaker ticket count: Check Nakama console

### Logs and Debugging

View Nakama logs:
```bash
docker-compose logs -f nakama
```

View database logs:
```bash
docker-compose logs -f cockroachdb
```

## License

MIT License - feel free to use this project for learning or commercial purposes.

## Acknowledgments

- [Heroic Labs Nakama](https://heroiclabs.com/docs/nakama/)
- [CockroachDB](https://www.cockroachlabs.com/)
- [React](https://react.dev/)
