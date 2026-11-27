import { mount } from 'svelte'
import './styles/tokens.css'
import App from './app.svelte'
import { createApiClient } from './lib/api.ts'

const target = document.getElementById('app')
if (!target) throw new Error('Missing #app element')

mount(App, { target, props: { api: createApiClient({ fetch: window.fetch.bind(window) }) } })
