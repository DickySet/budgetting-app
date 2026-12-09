import { StrictMode } from 'react'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { StoreProvider } from './store'
import App from './App'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/inter'
import './styles.css'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <App />
      </StoreProvider>
    </MotionConfig>
  </StrictMode>
)
