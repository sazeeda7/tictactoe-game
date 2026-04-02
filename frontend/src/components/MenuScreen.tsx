import { useNakamaStore } from '../store'

export default function MenuScreen() {
  const setScreen = useNakamaStore((state) => state.setScreen)
  const findMatch = useNakamaStore((state) => state.findMatch)

  const handleQuickPlay = () => {
    findMatch()
  }

  return (
    <div className="menu-screen">
      <div className="menu-grid">
        <div className="menu-card" onClick={handleQuickPlay}>
          <div className="menu-card-icon">⚡</div>
          <h3>Quick Play</h3>
          <p>Find a random opponent instantly</p>
        </div>
        
        <div className="menu-card" onClick={() => setScreen('private')}>
          <div className="menu-card-icon">🔗</div>
          <h3>Private Match</h3>
          <p>Create or join a private game</p>
        </div>
        
        <div className="menu-card" onClick={() => setScreen('leaderboard')}>
          <div className="menu-card-icon">🏆</div>
          <h3>Leaderboard</h3>
          <p>View rankings and your stats</p>
        </div>
      </div>
    </div>
  )
}
