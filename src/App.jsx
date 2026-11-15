import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="app">
      <section className="welcome-card" aria-labelledby="welcome-title">
        <p className="eyebrow">Your workspace is ready</p>
        <h1 id="welcome-title">Rotaboard</h1>
        <p className="description">
          A fresh React app, powered by Vite. Start building your rota.
        </p>
        <button className="counter" onClick={() => setCount((value) => value + 1)}>
          Clicked {count} {count === 1 ? 'time' : 'times'}
        </button>
      </section>
    </main>
  )
}

export default App
