import { useState } from 'react'
import { useNakamaStore } from '../store'

export default function PrivateMatch() {
  const [matchCode, setMatchCode] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [creating, setCreating] = useState(false)
  
  const createPrivateMatch = useNakamaStore((state) => state.createPrivateMatch)
  const joinMatch = useNakamaStore((state) => state.joinMatch)
  const setScreen = useNakamaStore((state) => state.setScreen)

  const handleCreate = async () => {
    setCreating(true)
    const matchId = await createPrivateMatch()
    if (matchId) {
      setMatchCode(matchId)
      await joinMatch(matchId)
    }
    setCreating(false)
  }

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!joinCode.trim()) return
    await joinMatch(joinCode.trim())
  }

  return (
    <div className="private-match-screen">
      <h2>Private Match</h2>
      
      {!matchCode ? (
        <>
          <div className="match-code-card">
            <h3>Create a New Game</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20, fontSize: '0.9rem' }}>
              Generate a unique match code to share with your friend
            </p>
            <button 
              className="btn" 
              onClick={handleCreate}
              disabled={creating}
            >
              {creating ? (
                <>
                  <span className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2, margin: 0 }} />
                  Creating...
                </>
              ) : (
                'Create Match'
              )}
            </button>
          </div>
          
          <div className="or-divider">
            <span>OR</span>
          </div>
          
          <form className="join-form" onSubmit={handleJoin}>
            <h3>Join a Game</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16, fontSize: '0.9rem' }}>
              Enter the match code shared by your friend
            </p>
            <div className="input-group">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter match code"
              />
            </div>
            <button 
              className="btn" 
              type="submit"
              disabled={!joinCode.trim()}
            >
              Join Match
            </button>
          </form>
        </>
      ) : (
        <div className="match-code-card">
          <h3>Share this code with your friend</h3>
          <div className="match-code">{matchCode}</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Waiting for opponent to join...
          </p>
          <div className="loading-spinner" style={{ margin: '20px auto' }} />
          <button 
            className="btn btn-secondary" 
            onClick={() => {
              setMatchCode('')
              setScreen('menu')
            }}
            style={{ marginTop: 16 }}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
