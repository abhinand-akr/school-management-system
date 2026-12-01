import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './theme.css'
import './index.css'
import App from './App.jsx'

document.documentElement.setAttribute(
  'data-theme',
  localStorage.getItem('school_theme') === 'dark' ? 'dark' : 'light',
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
