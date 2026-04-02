import { useEffect, useState } from 'react'
import { useNakamaStore } from '../store'

interface LeaderboardEntry {
  rank: number
  userId: string
  username: string
  wins: number
  losses: number
  draws: number
}

export default function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  
  const getLeaderboard = useNakamaStore((state) => state.getLeaderboard)
  const playerStats = useNakamaStore((state) => state.playerStats)
  const session = useNakamaStore((state) => state.session)

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true)
      const data = await getLeaderboard()
      setEntries(data)
      setLoading(false)
    }
    fetchLeaderboard()
  }, [getLeaderboard])

  const currentUserId = session?.user_id

  return (
    <div className="leaderboard-screen">
      <h2>Leaderboard</h2>
      
      <div className="user-stats-card">
        <h3>Your Stats</h3>
        <div className="stats-grid">
          <div className="stat-box wins">
            <div className="value">{playerStats.wins}</div>
            <div className="label">Wins</div>
          </div>
          <div className="stat-box losses">
            <div className="value">{playerStats.losses}</div>
            <div className="label">Losses</div>
          </div>
          <div className="stat-box draws">
            <div className="value">{playerStats.draws}</div>
            <div className="label">Draws</div>
          </div>
          <div className="stat-box">
            <div className="value">{playerStats.games}</div>
            <div className="label">Games</div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="matchmaking-screen">
          <div className="loading-spinner" />
          <p>Loading leaderboard...</p>
        </div>
      ) : (
        <div className="leaderboard-table">
          <div className="leaderboard-header">
            <span>Rank</span>
            <span>Player</span>
            <span>Wins</span>
            <span>Losses</span>
            <span>Draws</span>
          </div>
          
          {entries.length === 0 ? (
            <div className="leaderboard-row" style={{ justifyContent: 'center', padding: 40 }}>
              <span style={{ color: 'var(--text-muted)' }}>No players yet. Be the first!</span>
            </div>
          ) : (
            entries.map((entry) => (
              <div 
                key={entry.userId} 
                className={`leaderboard-row ${entry.userId === currentUserId ? 'current-user' : ''}`}
              >
                <span className={`rank ${entry.rank <= 3 ? 'top3' : ''}`}>
                  {entry.rank}
                </span>
                <div className="player">
                  <div className="player-avatar">
                    {entry.username?.charAt(0).toUpperCase() || '?'}
                  </div>
                  <span className="player-name-leaderboard">
                    {entry.username || 'Unknown'}
                    {entry.userId === currentUserId && ' (You)'}
                  </span>
                </div>
                <span className="stat wins">{entry.wins}</span>
                <span className="stat losses">{entry.losses}</span>
                <span className="stat">{entry.draws}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
