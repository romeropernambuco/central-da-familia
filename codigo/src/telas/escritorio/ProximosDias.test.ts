import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
// 19/12: "Próximos dias" no Escritório → Hoje. Só o casal vê e só o casal busca; olho fechado esconde os nomes.
const h = vi.hoisted(() => ({ papel: 'casal', oculto: false, buscou: false, dado: null as any }))
vi.mock('../../app/contexto', () => {
  const ctx = () => ({ api: {}, familia: { id: 'f', papel: h.papel }, oculto: h.oculto })
  return { useSessaoAtual: ctx, useOlhoApp: ctx }
})
vi.mock('../../app/useLeituraRemota', () => ({
  useLeituraRemota: (_c: string, buscar: unknown) => {
    h.buscou = !!buscar
    return { dado: buscar ? h.dado : null, erro: '', carregando: false, repetir() {} }
  },
}))
import { ProximosDias } from './ProximosDias'
import { esconderValores } from '../../lib/olho'

const NOME = 'NomeSentinelaPrivado'
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-19T15:00:00Z'))
  h.papel = 'casal'
  h.oculto = false
  h.dado = {
    fontes: {
      faturas: [
        { cartao_id: 'c1', cartao: 'Azul', mes: '2026-12', vencimento: '2026-12-21', total: 900, fechada: true },
      ],
      lembretes: [
        {
          id: 'l',
          titulo: `Ligar para ${NOME}`,
          detalhe: null,
          quando: '2026-12-22',
          repetir: 'nunca',
          para: 'casal',
          feito_em: null,
        },
      ],
      casa: { prestadores: [], gas: { trocas: [], media_dias: null, proxima_troca: null, avisar_em: null } },
    },
    falhas: ['faturas pagas'],
  }
})
afterEach(() => {
  vi.useRealTimers()
  esconderValores(false)
})
const html = () => renderToStaticMarkup(createElement(ProximosDias))

it('o casal vê os próximos 7 dias com data, origem, estado e o link da aba certa', () => {
  const t = html()
  expect(h.buscou).toBe(true)
  expect(t).toContain('Próximos 7 dias')
  expect(t).toContain('seg 21/12')
  expect(t).toContain('Fatura Azul')
  expect(t).toContain('Cartões · vence em 2 dias')
  expect(t).toContain('href="#/cartoes?secao=fatura&amp;entidade=c1&amp;periodo=2026-12"')
  expect(t).toContain('href="#/escritorio?aba=lembretes"')
  expect(t).toContain('Não deu para ler: faturas pagas.')
  expect(t).not.toMatch(/R\$|900/)
})

it.each(['equipe', 'pessoa'])('papel %s não vê nada e nem busca faturas ou lembretes', papel => {
  h.papel = papel
  expect(html()).toBe('')
  expect(h.buscou).toBe(false)
})

it('com o olho fechado os nomes viram pontinhos', () => {
  h.oculto = true
  esconderValores(true)
  const t = html()
  expect(t).not.toContain(NOME)
  expect(t).not.toContain('Azul')
  expect(t).toContain('•••')
  expect(t).toContain('Cartões · vence em 2 dias')
})

it('sem nada com data, diz isso', () => {
  h.dado = { fontes: {}, falhas: [] }
  expect(html()).toContain('Nada com data nos próximos 7 dias.')
})
