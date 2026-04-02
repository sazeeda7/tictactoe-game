import { useState, useEffect } from 'react'
import { useNakamaStore } from '../store'

export default function GameBoard() {
  const { 
    gameState, 
    makeMove, 
    setScreen, 
    currentMatch,
    socket,
    playerStats
  } = useNakamaStore()
  
  const [showGameOver, setShowGameOver] = useState(false)
  
  useEffect(() => {
    if (gameState.gameOver && !showGameOver) {
      setShowGameOver(true)
    }
  }, [gameState.gameOver])

  const isMyTurn = gameState.mySymbol === gameState.currentTurn
  const isMyMove = isMyTurn && !gameState.gameOver

  const handleCellClick = (index: number) => {
    if (!isMyMove || gameState.board[index]) return
    makeMove(index)
  }

  const handleRematch = () => {
    if (currentMatch && socket) {
      const data = JSON.stringify({ action: 'rematch' })
      socket.sendMatchState(currentMatch.match_id, 5, new TextEncoder().encode(data))
    }
    setShowGameOver(false)
    setScreen('menu')
  }

  const handleBackToMenu = () => {
    if (currentMatch && socket) {
      socket.leaveMatch(currentMatch.match_id)
    }
    setShowGameOver(false)
    setScreen('menu')
  }

  const getGameOverMessage = () => {
    if (gameState.draw) return "It's a Draw!"
    if (gameState.winner === gameState.mySymbol) return 'You Win!'
    return 'You Lose!'
  }

  const getGameOverClass = () => {
    if (gameState.draw) return 'draw'
    if (gameState.winner === gameState.mySymbol) return 'win'
    return 'lose'
  }

  return (
    <div className="game-board-container">
      <div className="game-header">
        <div className={`player-info ${gameState.currentTurn === gameState.opponent?.symbol ? 'active' : ''}`}>
          <div className={`player-symbol ${gameState.opponent?.symbol?.toLowerCase()}`}>
            {gameState.opponent?.symbol}
          </div>
          <span className="player-name">{gameState.opponent?.displayName || 'Opponent'}</span>
        </div>
        
        <div className="vs-divider">VS</div>
        
        <div className={`player-info ${isMyTurn ? 'active' : ''}`}>
          <div className={`player-symbol ${gameState.mySymbol?.toLowerCase()}`}>
            {gameState.mySymbol}
          </div>
          <span className="player-name">You</span>
        </div>
      </div>

      <div className="turn-indicator">
        {isMyTurn ? (
          <>
            <span className="dot" />
            Your turn
          </>
        ) : (
          <>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#94a3b8' }} />
            Opponent's turn
          </>
        )}
      </div>

      <div className="board">
        {gameState.board.map((cell, index) => (
          <div
            key={index}
            className={`cell ${cell?.toLowerCase() || ''} ${cell ? 'occupied' : ''}`}
            onClick={() => handleCellClick(index)}
            style={{ cursor: isMyMove && !cell ? 'pointer' : 'default' }}
          >
            {cell}
          </div>
        ))}
      </div>

      <div className="timer-bar">
        <div 
          className="progress" 
          style={{ width: `${(gameState.turnTimeRemaining / 30) * 100}%` }}
        />
      </div>

      {showGameOver && (
        <div className="game-over-modal">
          <div className="modal-content">
            <h2 className={getGameOverClass()}>
              {getGameOverMessage()}
              {gameState.winner === gameState.mySymbol && (
                <span style={{ display: 'block', fontSize: '1rem', color: '#14b8a6', marginTop: 8 }}>
                  +100 pts
                </span>
              )}
            </h2>
            
            <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg)', borderRadius: 12 }}>
              <p style={{ margin: 0, marginBottom: 8, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                Your Stats
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 20 }}>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--win)' }}>
                    {playerStats.wins}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Wins</div>
                </div>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--lose)' }}>
                    {playerStats.losses}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Losses</div>
                </div>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent)' }}>
                    {playerStats.draws}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Draws</div>
                </div>
              </div>
            </div>
            
            <div className="modal-buttons">
              <button className="btn" onClick={handleRematch}>
                Play Again
              </button>
              <button className="btn btn-secondary" onClick={handleBackToMenu}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
