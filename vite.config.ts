import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/').at(-1)
const accountName = process.env.GITHUB_REPOSITORY?.split('/')[0]
const isUserSite = repositoryName && accountName && repositoryName.toLowerCase() === `${accountName.toLowerCase()}.github.io`
const base = process.env.GITHUB_ACTIONS === 'true' && repositoryName && !isUserSite ? `/${repositoryName}/` : '/'

export default defineConfig({
  base,
  plugins: [react()],
})
