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
      <App />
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
