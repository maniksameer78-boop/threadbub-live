import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const directory = dirname(fileURLToPath(import.meta.url))
const vite = spawn(
  process.execPath,
  [join(directory, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'],
  { cwd: directory, stdio: 'inherit' },
)

vite.on('exit', (code) => {
  if (code !== 0) process.exit(code || 1)

  const server = spawn(process.execPath, ['server.js'], {
    cwd: directory,
    stdio: 'inherit',
  })

  server.on('error', (error) => {
    console.error('Could not start the website server:', error.message)
    process.exit(1)
  })
})
