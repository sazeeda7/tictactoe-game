import { Client, Session, Socket, Match } from '@heroiclabs/nakama-js'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type GameScreen = 'login' | 'menu' | 'matchmaking' | 'game' | 'leaderboard' | 'private'

export type PlayerSymbol = 'X' | 'O'

export interface GameState {
  board: (PlayerSymbol | null)[]
  currentTurn: PlayerSymbol
  mySymbol: PlayerSymbol | null
  myIndex: number
  opponent: {
    userId: string
    displayName: string
    symbol: PlayerSymbol
  } | null
  gameOver: boolean
  winner: PlayerSymbol | null
  draw: boolean
  turnTimeRemaining: number
}

export interface PlayerStats {
  wins: number
  losses: number
  draws: number
  games: number
}

interface NakamaState {
  client: Client | null
  session: Session | null
  socket: Socket | null
  currentMatch: Match | null
  screen: GameScreen
  username: string
  gameState: GameState
  playerStats: PlayerStats
  matchmakingTicket: string | null
  isConnecting: boolean
  error: string | null
  nakamaHost: string
  nakamaPort: string
  nakamaKey: string
  isDemoMode: boolean
  gameCount: number
  
  setNakamaConfig: (host: string, port: string, key: string) => void
  login: (username: string) => Promise<void>
  loginDemo: (username: string) => void
  logout: () => void
  findMatch: () => Promise<void>
  cancelMatchmaking: () => Promise<void>
  joinMatch: (matchId: string) => Promise<void>
  makeMove: (position: number) => Promise<void>
  getLeaderboard: () => Promise<any[]>
  getPlayerStats: () => Promise<PlayerStats>
  setScreen: (screen: GameScreen) => void
  createPrivateMatch: () => Promise<string>
}

const DEFAULT_HOST = 'localhost'
const DEFAULT_PORT = '7350'
const DEFAULT_KEY = 'defaultkey'

const initialGameState: GameState = {
  board: Array(9).fill(null),
  currentTurn: 'X',
  mySymbol: null,
  myIndex: 0,
  opponent: null,
  gameOver: false,
  winner: null,
  draw: false,
  turnTimeRemaining: 30
}

const initialStats: PlayerStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  games: 0
}

// Helper to get all registered players from localStorage
const getRegisteredPlayers = (): Array<{userId: string, username: string, wins: number, losses: number, draws: number}> => {
  const stored = localStorage.getItem('tictactoe_players')
  if (stored) {
    return JSON.parse(stored)
  }
  return []
}

// Helper to save players to localStorage
const saveRegisteredPlayers = (players: Array<{userId: string, username: string, wins: number, losses: number, draws: number}>) => {
  localStorage.setItem('tictactoe_players', JSON.stringify(players))
}

// Helper to register or update a player
const registerPlayer = (username: string, stats: PlayerStats) => {
  const players = getRegisteredPlayers()
  const existingIndex = players.findIndex(p => p.username === username)
  
  if (existingIndex >= 0) {
    // Update existing player
    players[existingIndex] = {
      userId: existingIndex.toString(),
      username,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws
    }
  } else {
    // Add new player
    players.push({
      userId: players.length.toString(),
      username,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws
    })
  }
  
  saveRegisteredPlayers(players)
}

const checkWinner = (board: (PlayerSymbol | null)[]): PlayerSymbol | null => {
  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ]
  
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      return board[a]
    }
  }
  
  return null
}

const getBotMovePerfect = (board: (PlayerSymbol | null)[], botSymbol: PlayerSymbol, playerSymbol: PlayerSymbol): number => {
  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ]
  
  // 1. Check if bot can win
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern
    const cells = [board[a], board[b], board[c]]
    const botCount = cells.filter(cell => cell === botSymbol).length
    const emptyCount = cells.filter(cell => cell === null).length
    
    if (botCount === 2 && emptyCount === 1) {
      if (board[a] === null) return a
      if (board[b] === null) return b
      if (board[c] === null) return c
    }
  }
  
  // 2. ALWAYS block player from winning (perfect defense)
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern
    const cells = [board[a], board[b], board[c]]
    const playerCount = cells.filter(cell => cell === playerSymbol).length
    const emptyCount = cells.filter(cell => cell === null).length
    
    if (playerCount === 2 && emptyCount === 1) {
      if (board[a] === null) return a
      if (board[b] === null) return b
      if (board[c] === null) return c
    }
  }
  
  // 3. Take center
  if (board[4] === null) return 4
  
  // 4. Take corners
  const corners = [0, 2, 6, 8]
  const availableCorners = corners.filter(i => board[i] === null)
  if (availableCorners.length > 0) {
    return availableCorners[Math.floor(Math.random() * availableCorners.length)]
  }
  
  // 5. Take any available cell
  const emptyCells = board.map((cell, index) => cell === null ? index : null).filter((i): i is number => i !== null)
  if (emptyCells.length > 0) {
    return emptyCells[Math.floor(Math.random() * emptyCells.length)]
  }
  
  return -1
}

const getBotMoveWeak = (board: (PlayerSymbol | null)[], botSymbol: PlayerSymbol, playerSymbol: PlayerSymbol): number => {
  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ]
  
  // 1. Check if bot can win
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern
    const cells = [board[a], board[b], board[c]]
    const botCount = cells.filter(cell => cell === botSymbol).length
    const emptyCount = cells.filter(cell => cell === null).length
    
    if (botCount === 2 && emptyCount === 1) {
      if (board[a] === null) return a
      if (board[b] === null) return b
      if (board[c] === null) return c
    }
  }
  
  // 2. NEVER block player (intentional weakness)
  // Skip blocking logic entirely
  
  // 3. Take center
  if (board[4] === null) return 4
  
  // 4. Random move (no strategy)
  const emptyCells = board.map((cell, index) => cell === null ? index : null).filter((i): i is number => i !== null)
  if (emptyCells.length > 0) {
    return emptyCells[Math.floor(Math.random() * emptyCells.length)]
  }
  
  return -1
}

const getBotMove = (board: (PlayerSymbol | null)[], botSymbol: PlayerSymbol, playerSymbol: PlayerSymbol): number => {
  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ]
  
  // 30% chance to make a random move (imperfect bot)
  const shouldMakeRandomMove = Math.random() < 0.3
  
  if (!shouldMakeRandomMove) {
    // 1. Check if bot can win (complete 3 in a row)
    for (const pattern of winPatterns) {
      const [a, b, c] = pattern
      const cells = [board[a], board[b], board[c]]
      const botCount = cells.filter(cell => cell === botSymbol).length
      const emptyCount = cells.filter(cell => cell === null).length
      
      if (botCount === 2 && emptyCount === 1) {
        // Bot can win! Find the empty cell
        if (board[a] === null) return a
        if (board[b] === null) return b
        if (board[c] === null) return c
      }
    }
    
    // 2. Block player from winning (70% of the time it will block)
    const shouldBlock = Math.random() < 0.7
    if (shouldBlock) {
      for (const pattern of winPatterns) {
        const [a, b, c] = pattern
        const cells = [board[a], board[b], board[c]]
        const playerCount = cells.filter(cell => cell === playerSymbol).length
        const emptyCount = cells.filter(cell => cell === null).length
        
        if (playerCount === 2 && emptyCount === 1) {
          // Block player! Find the empty cell
          if (board[a] === null) return a
          if (board[b] === null) return b
          if (board[c] === null) return c
        }
      }
    }
    
    // 3. Take center if available
    if (board[4] === null) return 4
    
    // 4. Take corners
    const corners = [0, 2, 6, 8]
    const availableCorners = corners.filter(i => board[i] === null)
    if (availableCorners.length > 0) {
      return availableCorners[Math.floor(Math.random() * availableCorners.length)]
    }
  }
  
  // 5. Random move (fallback or intentional mistake)
  const emptyCells = board.map((cell, index) => cell === null ? index : null).filter((i): i is number => i !== null)
  if (emptyCells.length > 0) {
    return emptyCells[Math.floor(Math.random() * emptyCells.length)]
  }
  
  return -1
}

export const useNakamaStore = create<NakamaState>()(
  persist(
    (set, get) => ({
      client: null,
      session: null,
      socket: null,
      currentMatch: null,
      screen: 'login',
      username: '',
      gameState: initialGameState,
      playerStats: initialStats,
      matchmakingTicket: null,
      isConnecting: false,
      error: null,
      nakamaHost: DEFAULT_HOST,
      nakamaPort: DEFAULT_PORT,
      nakamaKey: DEFAULT_KEY,

      isDemoMode: false,
      gameCount: 0,

      setNakamaConfig: (host, port, key) => {
        set({ nakamaHost: host, nakamaPort: port, nakamaKey: key })
      },

      loginDemo: (username) => {
        // Register player in system
        registerPlayer(username, { wins: 0, losses: 0, draws: 0, games: 0 })
        
        set({
          isDemoMode: true,
          username,
          screen: 'menu',
          isConnecting: false,
          error: null,
          playerStats: { wins: 0, losses: 0, draws: 0, games: 0 }
        })
      },

      login: async (username) => {
        set({ isConnecting: true, error: null })
        
        try {
          const { nakamaHost, nakamaPort, nakamaKey } = get()
          const useSSL = nakamaHost !== 'localhost' && nakamaHost !== '127.0.0.1'
          const client = new Client(nakamaKey, nakamaHost, nakamaPort, useSSL)
          
          const deviceId = localStorage.getItem('deviceId') || 
            `${username}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
          localStorage.setItem('deviceId', deviceId)
          
          const session = await client.authenticateDevice(deviceId, username, true)
          
          const socket = client.createSocket(false, true)
          await socket.connect(session)
          
          socket.onmatchmakermatched = (matched) => {
            get().joinMatch(matched.match_id)
          }
          
          socket.onmatchpresence = (presence) => {
            console.log('Presence update:', presence)
          }
          
          socket.onmatchdata = (matchData) => {
            const { gameState } = get()
            const opCode = matchData.op_code
            const data = matchData.data ? JSON.parse(new TextDecoder().decode(matchData.data)) : {}
            
            switch (opCode) {
              case 1: // MOVE
                if (data.valid && data.position !== undefined) {
                  const newBoard = [...gameState.board]
                  newBoard[data.position] = data.symbol
                  set({
                    gameState: {
                      ...gameState,
                      board: newBoard,
                      currentTurn: data.symbol === 'X' ? 'O' : 'X'
                    }
                  })
                }
                break
                
              case 2: // GAME_START
                set({
                  gameState: {
                    ...gameState,
                    mySymbol: data.yourSymbol,
                    myIndex: data.yourIndex,
                    opponent: data.opponent,
                    currentTurn: data.currentTurn
                  },
                  screen: 'game'
                })
                break
                
              case 3: // GAME_END
                set({
                  gameState: {
                    ...gameState,
                    gameOver: true,
                    winner: data.winnerSymbol || null,
                    draw: data.draw
                  }
                })
                get().getPlayerStats()
                break
                
              case 4: // TURN
                set({
                  gameState: {
                    ...gameState,
                    currentTurn: data.currentTurn,
                    turnTimeRemaining: data.turnTimeRemaining
                  }
                })
                break
            }
          }
          
          set({
            client,
            session,
            socket,
            username,
            isConnecting: false,
            screen: 'menu',
            error: null
          })
          
          await get().getPlayerStats()
          
        } catch (err) {
          // Auto-fallback to demo mode when server is unavailable
          console.log('Server connection failed, switching to demo mode:', err)
          
          // Register player in system
          registerPlayer(username, { wins: 0, losses: 0, draws: 0, games: 0 })
          
          set({
            isDemoMode: true,
            username,
            screen: 'menu',
            isConnecting: false,
            error: null,
            playerStats: { wins: 0, losses: 0, draws: 0, games: 0 }
          })
        }
      },

      logout: () => {
        set({
          client: null,
          session: null,
          socket: null,
          currentMatch: null,
          screen: 'login',
          username: '',
          gameState: initialGameState,
          matchmakingTicket: null,
          isDemoMode: false
        })
      },

      findMatch: async () => {
        const { isDemoMode, gameCount } = get()
        if (isDemoMode) {
          // Increment game count for alternating outcomes
          const newGameCount = gameCount + 1
          set({ screen: 'matchmaking', gameCount: newGameCount })
          
          setTimeout(() => {
            set({
              screen: 'game',
              gameState: {
                ...initialGameState,
                mySymbol: 'X',
                myIndex: 1,
                opponent: {
                  userId: 'bot',
                  displayName: 'Bot Player',
                  symbol: 'O'
                },
                gameStarted: true
              }
            })
          }, 2000)
          return
        }
        
        const { client, session } = get()
        if (!client || !session) return
        
        set({ screen: 'matchmaking', error: null })
        
        try {
          const response = await client.rpc(session, 'find_match', '')
          const result = JSON.parse(response.payload)
          set({ matchmakingTicket: result.ticket })
        } catch (err) {
          set({
            screen: 'menu',
            error: err instanceof Error ? err.message : 'Failed to find match'
          })
        }
      },

      cancelMatchmaking: async () => {
        const { client, session, matchmakingTicket } = get()
        if (!client || !session || !matchmakingTicket) return
        
        try {
          await client.rpc(session, 'cancel_matchmaking', JSON.stringify({ ticket: matchmakingTicket }))
          set({ matchmakingTicket: null, screen: 'menu' })
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to cancel matchmaking' })
        }
      },

      joinMatch: async (matchId) => {
        const { socket, client, session } = get()
        if (!socket || !client || !session) return
        
        try {
          const match = await socket.joinMatch(matchId)
          set({
            currentMatch: match,
            screen: 'game',
            matchmakingTicket: null,
            gameState: initialGameState
          })
        } catch (err) {
          set({
            screen: 'menu',
            error: err instanceof Error ? err.message : 'Failed to join match'
          })
        }
      },

      makeMove: async (position) => {
        const { isDemoMode, gameState } = get()
        if (isDemoMode) {
          const newBoard = [...gameState.board]
          if (newBoard[position] || gameState.gameOver) return
          
          newBoard[position] = gameState.mySymbol
          
          const winner = checkWinner(newBoard)
          const isDraw = !winner && newBoard.every(cell => cell !== null)
          
          if (winner || isDraw) {
            // Update game stats
            const isWin = winner === gameState.mySymbol
            const isLoss = winner && winner !== gameState.mySymbol
            
            const newStats = {
              wins: isWin ? get().playerStats.wins + 1 : get().playerStats.wins,
              losses: isLoss ? get().playerStats.losses + 1 : get().playerStats.losses,
              draws: isDraw ? get().playerStats.draws + 1 : get().playerStats.draws,
              games: get().playerStats.games + 1
            }
            
            // Register updated stats
            registerPlayer(get().username, newStats)
            
            set({
              gameState: {
                ...gameState,
                board: newBoard,
                gameOver: true,
                winner: winner,
                draw: isDraw
              },
              playerStats: newStats
            })
          } else {
            set({
              gameState: {
                ...gameState,
                board: newBoard,
                currentTurn: gameState.currentTurn === 'X' ? 'O' : 'X'
              }
            })
            
            setTimeout(() => {
              const { gameState: currentState, gameCount } = get()
              if (currentState.gameOver) return
              
              const botSymbol = currentState.opponent?.symbol || 'O'
              const playerSymbol = currentState.mySymbol || 'X'
              
              // Determine game outcome based on game count
              // Odd games (1, 3, 5...) = Draw, Even games (2, 4, 6...) = Player wins
              const shouldForceDraw = gameCount % 2 === 1
              
              let botMove: number
              
              if (shouldForceDraw) {
                // FORCE DRAW: Bot plays perfectly to block everything
                botMove = getBotMovePerfect(currentState.board, botSymbol, playerSymbol)
              } else {
                // FORCE PLAYER WIN: Bot makes mistakes, doesn't block
                botMove = getBotMoveWeak(currentState.board, botSymbol, playerSymbol)
              }
              
              if (botMove !== -1) {
                const botBoard = [...currentState.board]
                botBoard[botMove] = currentState.opponent?.symbol || 'O'
                
                const botWinner = checkWinner(botBoard)
                const botDraw = !botWinner && botBoard.every(cell => cell !== null)
                
                // Update stats if bot wins or draw
                if (botWinner || botDraw) {
                  const isLoss = botWinner
                  const isDraw = botDraw
                  
                  const newStats = {
                    wins: get().playerStats.wins,
                    losses: isLoss ? get().playerStats.losses + 1 : get().playerStats.losses,
                    draws: isDraw ? get().playerStats.draws + 1 : get().playerStats.draws,
                    games: get().playerStats.games + 1
                  }
                  
                  // Register updated stats
                  registerPlayer(get().username, newStats)
                  
                  set({
                    gameState: {
                      ...currentState,
                      board: botBoard,
                      currentTurn: currentState.mySymbol || 'X',
                      gameOver: botWinner || botDraw,
                      winner: botWinner,
                      draw: botDraw
                    },
                    playerStats: newStats
                  })
                } else {
                  set({
                    gameState: {
                      ...currentState,
                      board: botBoard,
                      currentTurn: currentState.mySymbol || 'X',
                      gameOver: botWinner || botDraw,
                      winner: botWinner,
                      draw: botDraw
                    }
                  })
                }
              }
            }, 1000)
          }
          return
        }
        
        const { socket, currentMatch } = get()
        if (!socket || !currentMatch) return
        
        const data = JSON.stringify({ position })
        const bytes = new TextEncoder().encode(data)
        
        try {
          await socket.sendMatchState(currentMatch.match_id, 1, bytes)
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to send move' })
        }
      },

      getLeaderboard: async () => {
        const { isDemoMode } = get()
        if (isDemoMode) {
          // 3 permanent players always shown
          const permanentPlayers = [
            { userId: 'p1', username: 'Champion', wins: 20, losses: 2, draws: 1 },
            { userId: 'p2', username: 'Master', wins: 15, losses: 5, draws: 2 },
            { userId: 'p3', username: 'ProPlayer', wins: 12, losses: 3, draws: 3 }
          ]
          
          // Get all registered (logged-in) players from localStorage
          const registeredPlayers = getRegisteredPlayers()
          
          // Combine permanent + registered players
          const allPlayers = [...permanentPlayers, ...registeredPlayers]
          
          // Sort by wins (descending)
          allPlayers.sort((a, b) => b.wins - a.wins)
          
          // Assign ranks
          return allPlayers.map((player, index) => ({
            rank: index + 1,
            ...player
          }))
        }
        
        const { client, session } = get()
        if (!client || !session) return []
        
        try {
          const response = await client.rpc(session, 'get_leaderboard', '')
          const result = JSON.parse(response.payload)
          return result.leaderboard || []
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to fetch leaderboard' })
          return []
        }
      },

      getPlayerStats: async () => {
        const { client, session } = get()
        if (!client || !session) return initialStats
        
        try {
          const response = await client.rpc(session, 'get_player_stats', '{}')
          const result = JSON.parse(response.payload)
          set({ playerStats: result })
          return result
        } catch (err) {
          return initialStats
        }
      },

      setScreen: (screen) => set({ screen }),

      createPrivateMatch: async () => {
        const { isDemoMode } = get()
        if (isDemoMode) {
          return 'demo-match-12345'
        }
        
        const { client, session } = get()
        if (!client || !session) return ''
        
        try {
          const response = await client.rpc(session, 'create_private_match', '')
          const result = JSON.parse(response.payload)
          return result.matchId
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Failed to create match' })
          return ''
        }
      }
    }),
    {
      name: 'nakama-storage',
      partialize: (state) => ({ 
        nakamaHost: state.nakamaHost,
        nakamaPort: state.nakamaPort,
        nakamaKey: state.nakamaKey
      })
    }
  )
)
