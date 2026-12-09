import { StrictMode } from 'react'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { StoreProvider } from './store'
import App from './App'
import { pasangSW } from './lib/versi'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/inter'
import './styles.css'

pasangSW()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <App />
      </StoreProvider>
    </MotionConfig>
  </StrictMode>
)
