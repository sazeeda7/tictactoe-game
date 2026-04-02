import { useState } from 'react'
import { useNakamaStore } from '../store'

export default function LoginScreen() {
  const [username, setUsername] = useState('')
  const [host, setHost] = useState('localhost')
  const [port, setPort] = useState('7350')
  const [key, setKey] = useState('defaultkey')
  const [showConfig, setShowConfig] = useState(false)
  
  const login = useNakamaStore((state) => state.login)
  const loginDemo = useNakamaStore((state) => state.loginDemo)
  const setNakamaConfig = useNakamaStore((state) => state.setNakamaConfig)
  const isConnecting = useNakamaStore((state) => state.isConnecting)
  const error = useNakamaStore((state) => state.error)

  const handleDemoMode = () => {
    const demoName = username.trim() || 'Player'
    loginDemo(demoName)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim()) return
    
    setNakamaConfig(host, port, key)
    await login(username.trim())
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>Tic-Tac-Toe</h1>
        <p className="subtitle">Multiplayer with Nakama</p>
        
        <h2>Who are you?</h2>
        
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}
        
        <form onSubmit={handleLogin}>
          <div className="input-group">
            <label htmlFor="username">Nickname</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your nickname"
              maxLength={20}
              disabled={isConnecting}
            />
          </div>
          
          <button
            type="submit"
            className="btn"
            disabled={!username.trim() || isConnecting}
          >
            {isConnecting ? (
              <>
                <span className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2, margin: 0 }} />
                Connecting...
              </>
            ) : (
              'Continue'
            )}
          </button>
        </form>
        
        <button
          className="btn btn-secondary"
          style={{ marginTop: 12, background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}
          onClick={handleDemoMode}
          disabled={isConnecting}
        >
          {isConnecting ? 'Loading...' : '▶ Play Demo Mode (No Server Needed)'}
        </button>
        
        <div style={{ textAlign: 'center', margin: '16px 0', color: '#64748b', fontSize: '0.875rem' }}>
          — or connect to server —
        </div>
        
        <button
          className="btn btn-outline"
          style={{ marginTop: 0 }}
          onClick={() => setShowConfig(!showConfig)}
        >
          {showConfig ? 'Hide Server Config' : 'Server Settings'}
        </button>
        
        {showConfig && (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="input-group">
              <label>Host</label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="localhost"
              />
            </div>
            <div className="input-group">
              <label>Port</label>
              <input
                type="text"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                placeholder="7350"
              />
            </div>
            <div className="input-group">
              <label>Server Key</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="defaultkey"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
