import React from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import '@/index.css'

const isNativePlatform = Capacitor.isNativePlatform()
const nativePlatform = isNativePlatform ? Capacitor.getPlatform() : 'web'

document.documentElement.classList.toggle('is-capacitor', isNativePlatform)
document.documentElement.classList.toggle('is-android', nativePlatform === 'android')
document.body.classList.toggle('is-capacitor', isNativePlatform)
document.body.classList.toggle('is-android', nativePlatform === 'android')

const isDesktopMascot = new URLSearchParams(window.location.search).get('mascot') === '1'
const root = ReactDOM.createRoot(document.getElementById('root'))

if (isDesktopMascot) {
  Promise.all([
    import('@/desktop/DesktopMascotApp.jsx'),
    import('@/desktop/desktopMascot.css'),
  ]).then(([{ default: DesktopMascotApp }]) => {
    root.render(<DesktopMascotApp />)
  })
} else {
  import('@/App.jsx').then(({ default: App }) => {
    root.render(<App />)
  })
}
