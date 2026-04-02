import { useNakamaStore } from '../store'

export default function MatchmakingScreen() {
  const cancelMatchmaking = useNakamaStore((state) => state.cancelMatchmaking)

  return (
    <div className="matchmaking-screen">
      <div className="loading-spinner" />
      <h2>Finding a random player...</h2>
      <p>It usually takes 5-10 seconds</p>
      <button className="btn btn-secondary" onClick={cancelMatchmaking}>
        Cancel
      </button>
    </div>
  )
}
