import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { isIP } from 'node:net'
import buildPwa from './scripts/pwa/build-pwa.js'

function verifyHostedConfiguration(mode, command) {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  let api
  try {
    api = new URL(env.VITE_API_URL)
  } catch {
    throw new Error('El entorno requiere un origen HTTPS explícito en VITE_API_URL.')
  }
  if (api.protocol !== 'https:' || api.origin !== env.VITE_API_URL ||
      isIP(api.hostname.replace(/^\[|\]$/g, '')) || !api.hostname.includes('.') ||
      /\.(?:localhost|local|invalid)$/.test(api.hostname)) {
    throw new Error('VITE_API_URL debe ser el origen HTTPS de la API correspondiente, sin ruta ni credenciales.')
  }
  if (mode === 'qa' && env.VITE_API_URL === 'https://riegar-api-demo.onrender.com') {
    throw new Error('QA requiere una API de pruebas separada de la API pública.')
  }
  if (mode !== 'staging' && !(mode === 'qa' && command === 'serve')) {
    let appOrigin
    try { appOrigin = new URL(env.VITE_APP_ORIGIN) } catch {
      throw new Error('La compilación requiere el origen del frontend en VITE_APP_ORIGIN.')
    }
    if (appOrigin.protocol !== 'https:' || appOrigin.origin !== env.VITE_APP_ORIGIN) {
      throw new Error('VITE_APP_ORIGIN debe ser un origen HTTPS exacto.')
    }
  }
  if (env.VITE_RIEGAR_V2_MOCK === 'true') {
    throw new Error('El entorno exige que el modo de API simulada esté deshabilitado.')
  }
  if (command === "build" && process.env.NODE_ENV && process.env.NODE_ENV !== 'production') {
    throw new Error('La compilación requiere NODE_ENV=production.')
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const devServer = command === 'serve' && !isPreview
  if (mode === 'qa' || (command === 'build' && ['staging', 'production'].includes(mode))) {
    verifyHostedConfiguration(mode, command)
  }
  return {
    define: { __RIEGAR_DEV_SERVER__: JSON.stringify(devServer) },
    plugins: [react(), buildPwa()],
    resolve: {
      alias: { '@': '/src' }
    }
  }
})
