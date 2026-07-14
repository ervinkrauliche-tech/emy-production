import React from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import App from '@/App.jsx'
import '@/index.css'

const isNativePlatform = Capacitor.isNativePlatform()
const nativePlatform = isNativePlatform ? Capacitor.getPlatform() : 'web'

document.documentElement.classList.toggle('is-capacitor', isNativePlatform)
document.documentElement.classList.toggle('is-android', nativePlatform === 'android')
document.body.classList.toggle('is-capacitor', isNativePlatform)
document.body.classList.toggle('is-android', nativePlatform === 'android')

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)
