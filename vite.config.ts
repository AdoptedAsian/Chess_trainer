import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `base: './'` makes the built site work from any sub-path,
// such as https://<user>.github.io/chess_trainer/ on GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
})
