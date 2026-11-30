import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
const paginas = env.GITHUB_PAGES === 'true'
const base = paginas ? '/Agendamento-Harmonize/' : './'

export default defineConfig({
  base,
  plugins: [tailwind()]
})
