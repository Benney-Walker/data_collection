import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Puts the styles in the page itself, so it can show something without waiting for another download.
function inlineCss() {
  return {
    name: 'inline-css',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/g,
        (tag, file) => (bundle[file] ? `<style>${bundle[file].source}</style>` : tag)),
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  // The same as vercel.json does for the live pages.
  server: { proxy: { '/api': 'http://localhost:8080' } },
  plugins: [react(), inlineCss()],
  build: {
    rolldownOptions: {
      // React rarely changes, so phones keep it when only the app's own code is updated.
      output: { codeSplitting: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] } },
    },
  },
})
