import { useNakamaStore } from './store'
import LoginScreen from './components/LoginScreen'
import MenuScreen from './components/MenuScreen'
import MatchmakingScreen from './components/MatchmakingScreen'
import GameBoard from './components/GameBoard'
import Leaderboard from './components/Leaderboard'
import PrivateMatch from './components/PrivateMatch'
import './index.css'

function App() {
  const screen = useNakamaStore((state) => state.screen)
  const username = useNakamaStore((state) => state.username)
  const playerStats = useNakamaStore((state) => state.playerStats)
  const isDemoMode = useNakamaStore((state) => state.isDemoMode)
  const logout = useNakamaStore((state) => state.logout)
  const setScreen = useNakamaStore((state) => state.setScreen)

  const renderScreen = () => {
    switch (screen) {
      case 'login':
        return <LoginScreen />
      case 'menu':
        return <MenuScreen />
      case 'matchmaking':
        return <MatchmakingScreen />
      case 'game':
        return <GameBoard />
      case 'leaderboard':
        return <Leaderboard />
      case 'private':
        return <PrivateMatch />
      default:
        return <LoginScreen />
    }
  }

  return (
    <div className="app">
      {screen !== 'login' && (
        <nav className="navbar">
          <div className="navbar-brand">
            <h1>Tic-Tac-Toe</h1>
          </div>
          <div className="navbar-user">
            <div className="user-info">
              <span className="username">{username}</span>
              <span className="user-stats">
                W: {playerStats.wins} | L: {playerStats.losses} | D: {playerStats.draws}
                {isDemoMode && ' | 🎮 DEMO'}
              </span>
            </div>
            {screen !== 'game' && (
              <>
                <button onClick={() => setScreen('menu')}>Menu</button>
                <button onClick={logout}>Logout</button>
              </>
            )}
          </div>
        </nav>
      )}
      <main className="game-content">
        {renderScreen()}
      </main>
    </div>
  )
}

export default App
