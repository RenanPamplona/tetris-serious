import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const saved = localStorage.getItem('theme')
const isDark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
if (isDark) document.documentElement.classList.add('dark')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
