// Primeiro: polyfills para navegadores de Smart TV antigos (precisam rodar antes do Svelte).
import './lib/legacy.ts'
import { mount } from 'svelte'
import App from './App.svelte'
import { armAudio } from './lib/sound.ts'
// Fontes hospedadas junto do app (nada vem de terceiros). Só os pesos usados e só o
// alfabeto latino (cobre PT-BR e EN); o resto cai na fonte do sistema.
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import './app.css'

const target = document.getElementById('app')
if (!target) throw new Error('Elemento #app não encontrado.')

// Som: liberado no primeiro toque ou tecla (regra dos navegadores).
armAudio()

export default mount(App, { target })
