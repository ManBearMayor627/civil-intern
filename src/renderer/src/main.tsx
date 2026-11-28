import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppProvider } from '@/app-context'
import { App } from '@/App'
import { Splash, shouldPlayIntro } from '@/components/Splash'

function Root() {
  const [intro, setIntro] = useState(shouldPlayIntro)
  return (
    <>
      {/* inert while the intro plays, so nothing behind it can be focused or clicked */}
      <div className="h-full" inert={intro}>
        <App />
      </div>
      {intro && <Splash onDone={() => setIntro(false)} />}
    </>
  )
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <AppProvider>
      <Root />
    </AppProvider>
  </StrictMode>
)
