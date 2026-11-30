import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/base.css'
import { mountChooser } from './styles/chooser'
import { applyPalette } from './styles/palette'
import { applyTypography } from './styles/typography'
import { startSplash } from './splash/start'
import { App } from './App'

applyPalette()
const font = applyTypography()
startSplash()
mountChooser(font)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
