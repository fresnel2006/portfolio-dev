import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import Portfolio from './portfolio.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Portfolio />
  </StrictMode>,
)
