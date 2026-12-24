// Página de prévia do protótipo "Quem paga 2029": só para ver e tirar print no modo de exemplo.
// O endereço escolhe o que mostrar: ?olho=fechado esconde valores e nomes; ?tema=claro troca o tema.
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree'
import '@fontsource-variable/bricolage-grotesque'
import '../base.css'
import { Proposta } from './Proposta'

const pedido = new URLSearchParams(window.location.search)
const raiz = document.getElementById('previa-root')
if (raiz)
  createRoot(raiz).render(
    createElement(Proposta, {
      // a prévia é do casal: os números são inventados
      papel: 'casal',
      esconder: pedido.get('olho') === 'fechado',
      tema: pedido.get('tema') === 'claro' ? 'claro' : 'escuro',
    }),
  )
