import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Envelope } from '../api/tipos'
const estado = vi.hoisted(() => ({ oculto: false }))
vi.mock('../app/contexto', () => {
  const useApp = () => ({ oculto: estado.oculto, familia: { papel: 'casal' } })
  return {
    useApp,
    useSessaoAtual: useApp,
    useAcoes: useApp,
    useDadosDoDia: useApp,
    useOlhoApp: useApp,
    useFolhaLancar: useApp,
  }
})
vi.mock('../app/useMembros', () => ({ useAdultos: () => 2 }))
import { RitmoMes } from './RitmoMes'
import { esconderValores } from '../lib/olho'

// 19/12: no orçamento do outro, "Semana e mês" escrevia "Bruno fecha o mês dentro do combinado." com o olho fechado.
// O defeito já estava no app publicado (e10904b). O nome é sentinela: não pode aparecer em texto nem em atributo.
const NOME = 'NomeSentinelaPrivado'
const envelope = {
  id: 'e-outro',
  nome: 'Pessoal',
  regra: 'mensal',
  limite_mes: 3000,
  gasto_mes: 100,
  livre: 2900,
} as Envelope

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-19T15:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
  estado.oculto = false
  esconderValores(false)
})

it('olho aberto: o nome de quem é o orçamento aparece na frase do mês', () => {
  const html = renderToStaticMarkup(createElement(RitmoMes, { e: envelope, quem: NOME }))
  expect(html).toContain(`${NOME} fecha o mês dentro do combinado.`)
})

it('olho fechado: o nome some da frase, do texto e dos atributos', () => {
  estado.oculto = true
  esconderValores(true)
  const html = renderToStaticMarkup(createElement(RitmoMes, { e: envelope, quem: NOME }))
  expect(html).not.toContain(NOME)
  expect(html).toContain('••• fecha o mês dentro do combinado.')
})
