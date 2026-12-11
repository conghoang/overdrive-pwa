import { render } from 'preact'
import { App } from './app'
import { isConfigured } from './lib/api'
import * as store from './lib/store'
import { startHistorySync } from './lib/history-sync'
import { startUpdateChecks } from './lib/updater'
import { initTheme } from './lib/theme'
import { initCarPhoto } from './lib/settings'
import './styles/tokens.css'
import './styles/global.css'
import './styles/sprites.generated.css'

// Before render, so the first paint is already in the right theme.
initTheme()

// Async (IndexedDB): the first paint shows the bundled default and the stored
// photo swaps in when it resolves.
void initCarPhoto()

if (isConfigured()) { store.start(); startHistorySync() }
startUpdateChecks()

render(<App />, document.getElementById('app')!)
