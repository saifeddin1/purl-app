import { createRoot } from 'react-dom/client'
import '@fontsource/figtree/latin-400.css'; import '@fontsource/figtree/latin-600.css'; import '@fontsource/figtree/latin-700.css'
import '@fontsource/grandstander/latin-600.css'; import '@fontsource/grandstander/latin-800.css'
import '@fontsource/baloo-bhaijaan-2/arabic-400.css'; import '@fontsource/baloo-bhaijaan-2/arabic-600.css'; import '@fontsource/baloo-bhaijaan-2/arabic-800.css'
import './style.css'
import { App } from './App'
import { refresh } from './store'

createRoot(document.getElementById('root')!).render(<App />)
void refresh()
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
