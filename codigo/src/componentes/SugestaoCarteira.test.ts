import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { Api } from '../api/tipos'
import { apiExemplo } from '../api/exemplo'
import { esconderValores } from '../lib/olho'
import type { Decisoes } from '../lib/sugestaoCarteira'
import { DocumentoTeste } from '../telas/escritorio/numeros.dom-teste'
import { SugestaoCarteira } from './SugestaoCarteira'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Família inventada, em 23/12/2026. Contas: fatura 7.000 + Casa 1.000. Salários: Ana 4.000 e Bruno 3.000.
const recebimento = (id: string, valor: number, tipo: string, recebido_em: string | null) => ({
  id,
  dono_membro: 'm',
  dono_nome: 'Ana',
  descricao: id,
  valor,
  mes_previsto: '2026-12',
  mes_novo: null,
  tipo,
  certo: true,
  recebido_em,
  valor_recebido: null,
  meu: true,
})
const envelope = (id: string, nome: string, livre: number, dono: string | null) => ({
  id,
  nome,
  livre,
  casa: !dono,
  dono,
  dono_id: dono && id,
  dono_papel: dono && 'casal',
})
const RESUMO = {
  livre_mes: 5000,
  envelopes: [
    envelope('ana', 'Limite da Ana', 4000, 'Ana'),
    envelope('bruno', 'Limite do Bruno', 3000, 'Bruno'),
    envelope('casa', 'Casa', 1000, null),
  ],
}

async function montar(op: { config?: Record<string, unknown>; api?: Partial<Api>; ctx?: Partial<Ctx> } = {}) {
  vi.useFakeTimers({ now: new Date('2026-12-23T15:00:00Z'), toFake: ['Date'] })
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/carteira', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const config: Record<string, unknown> = { reserva_emergencia: { meses: 6, custoMes: 10000 }, ...op.config }
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => {
    config[k] = v
  })
  const recebimentos = vi.fn(async () => [
    recebimento('Pagamento da Ana', 20000, 'salario', '2026-12-22'),
    recebimento('Retorno da obra', 1000, 'retorno', '2026-12-23'),
  ])
  const api = {
    ...apiExemplo,
    config: async (_f: string, k: string, padrao: unknown) => config[k] ?? padrao,
    salvarConfig,
    recebimentos,
    guardadoHoje: async () => ({
      total: 45000,
      aplicacoes: [{ id: 'x', saldo: 45000, liquidez: 'diaria', vence_em: null }],
    }),
    faturas: async () => [
      { cartao_id: 'a', cartao: 'Azul', mes: '2026-12', vencimento: '2026-12-28', total: 7000, fechada: true },
    ],
    faturasBanco: async () => [],
    saldosConta: async () => [{ id: 's', nome: 'Conta', valor: 21000, conferidoEm: '2026-12-23' }],
    aluguelCaderno: async () => ({}),
    negocios: async () => [],
    ...op.api,
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    resumo: RESUMO,
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f().then(
        () => true,
        () => false,
      ),
    ...op.ctx,
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = async (oculto: boolean) => {
    esconderValores(oculto)
    const value = { ...ctx, oculto }
    await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(SugestaoCarteira))))
    await act(async () => new Promise(r => setTimeout(r, 120)))
  }
  await desenhar(!!ctx.oculto)
  const botoes = (nome: string) =>
    box.buscar(n => n.tagName === 'BUTTON' && (n.textContent.trim() === nome || n.getAttribute('aria-label') === nome))
  const clicar = async (nome: string, qual = 0) => {
    await act(async () => botoes(nome)[qual].click())
    await act(async () => {})
  }
  const decisoes = () => salvarConfig.mock.lastCall![2] as Decisoes
  return {
    box,
    texto: () => box.textContent.replace(/\s+/g, ' '),
    botoes,
    clicar,
    desenhar,
    decisoes,
    salvarConfig,
    recebimentos,
  }
}
const ANA = 'rec:Pagamento da Ana:2026-12'

it('mostra a sugestão na ordem: contas, salário de cada um, guardar', async () => {
  const a = await montar()
  expect(a.texto()).toMatch(/Dá para guardar R\$ ?6\.000 dos R\$ ?21\.000 que entraram\./)
  expect(a.texto()).toMatch(
    /Contas do mêsR\$ ?8\.000Salário: AnaR\$ ?4\.000Salário: BrunoR\$ ?3\.000GuardarR\$ ?5\.000/,
  )
  expect(a.texto()).toContain('É extra: conta só neste mês')
  expect(a.texto()).toMatch(/Reserva: 5,1 de 6 meses/)
  expect(a.texto()).toMatch(/2029: R\$ ?[\d.]+ a mais por mês/)
  expect(a.texto()).toMatch(/Total que entrouR\$ ?21\.000/)
})

it('Confirmar só anota a decisão, e Desfazer apaga', async () => {
  const a = await montar()
  await a.clicar('Confirmar')
  expect(a.salvarConfig).toHaveBeenCalledTimes(1)
  expect(a.salvarConfig.mock.calls[0][1]).toBe('carteira_decisoes')
  expect(a.decisoes()[ANA]).toMatchObject({
    s: 'ok',
    contas: 8000,
    salarios: { ana: 4000, bruno: 3000 },
    guarda: 5000,
    sobra: 0,
    em: '2026-12-23',
  })
  expect(a.texto()).toMatch(/Anotado\. Agora é com vocês, no banco: guardar R\$ ?5\.000/)
  await a.clicar('Já guardamos')
  expect(a.decisoes()[ANA]).toMatchObject({ feito: '2026-12-23' })
  expect(a.texto()).toMatch(/Hoje cobre 4,5 meses\. Se R\$ ?1\.000 forem para ela/)
  await a.clicar('Desfazer')
  expect(a.decisoes()).toEqual({})
})

it('Mudar: aumentar um salário tira do guardado e avisa quanto piora 2029', async () => {
  const a = await montar()
  await a.clicar('Mudar')
  expect(a.texto()).not.toContain('Isso piora 2029')
  await a.clicar('Aumentar: Salário: Bruno')
  expect(a.texto()).toMatch(/Isso piora 2029\. Gastar R\$ ?500 a mais, todo mês, tira R\$ ?[\d.]+ por mês de 2029\./)
  await a.clicar('Só desta vez')
  expect(a.texto()).toMatch(/Gastar R\$ ?500 a mais, só desta vez, tira/)
  expect(a.salvarConfig).not.toHaveBeenCalled()
  await a.clicar('Confirmar')
  expect(a.decisoes()[ANA]).toMatchObject({ salarios: { ana: 4000, bruno: 3500 }, guarda: 4500, modo: 'vez' })
})

it('Mudar: diminuir melhora 2029, e Voltar à sugestão desfaz sem gravar', async () => {
  const a = await montar()
  await a.clicar('Mudar')
  await a.clicar('Diminuir: Salário: Ana')
  expect(a.texto()).toContain('Isso melhora 2029.')
  await a.clicar('Voltar à sugestão')
  expect(a.texto()).not.toContain('Isso melhora 2029.')
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('Agora não: fica sem destino e dá para ver a sugestão de novo', async () => {
  const a = await montar()
  await a.clicar('Agora não')
  expect(a.decisoes()[ANA]).toEqual({ s: 'depois', em: '2026-12-23' })
  expect(a.texto()).toContain('Ficou sem destino. Nada foi anotado.')
  await a.clicar('Ver a sugestão de novo')
  expect(a.decisoes()).toEqual({})
})

it('se não salvar, avisa e a sugestão continua lá', async () => {
  const a = await montar({
    api: {
      salvarConfig: async () => {
        throw new Error('sem rede')
      },
    },
  })
  await a.clicar('Confirmar')
  expect(a.texto()).toContain('Não foi possível salvar. Tente de novo.')
  expect(a.texto()).not.toContain('Anotado.')
})

it('sem o saldo da conta e sem o custo do mês: "falta informar", nunca zero', async () => {
  const a = await montar({ api: { saldosConta: undefined }, config: { reserva_emergencia: {} } })
  expect(a.texto()).toContain('Falta informar o saldo da conta para saber quanto dá para guardar.')
  expect(a.texto()).toContain('GuardarFalta informar o saldo')
  expect(a.texto()).toContain('Reserva: falta informar')
  expect(a.texto()).not.toMatch(/Dá para guardar|GuardarR\$/)
})

it('sem dinheiro novo no mês, diz isso e não mostra gráfico', async () => {
  const a = await montar({ api: { recebimentos: async () => [] } })
  expect(a.texto()).toContain('Nada entrou neste mês até agora.')
  expect(a.texto()).not.toContain('Para onde vai o dinheiro de dezembro?')
})

it('tudo que rende: o que não está no app aparece como falta informar', async () => {
  const a = await montar()
  expect(a.texto()).toContain('Energia solarFalta informar')
  expect(a.texto()).toContain('Dinheiro emprestadoFalta informar')
  expect(a.texto()).toMatch(/Retorno de negócios neste mêsR\$ ?1\.000/)
  expect(a.texto()).toMatch(/Em 2029, isso cobre \d+% do que vocês precisam/)
})

it('Pergunte à Carteira: as 3 perguntas respondem e dizem o que é estimativa', async () => {
  const a = await montar()
  await a.clicar('E se a gente guardar todo mês?')
  expect(a.texto()).toMatch(/2029 ganha R\$ ?[\d.]+ por mês\. ?É guardando R\$ ?5\.000 todo mês/)
  await a.clicar('E se o salário de cada um subir?')
  expect(a.texto()).toMatch(/Com R\$ ?500 a mais para cada um, 2029 perde R\$ ?[\d.]+ por mês/)
  await a.clicar('Quando a reserva chega à meta?')
  expect(a.texto()).toContain('Em 2 meses, contando de dezembro.')
  expect(a.texto()).toContain('Estimativa')
})

it('olho aberto → fechado → aberto: some valor, nome, porcentagem, gráfico e rótulo', async () => {
  const a = await montar()
  await a.desenhar(true)
  expect(a.texto()).toContain('Valores escondidos. Gráfico escondido.')
  expect(a.texto()).not.toMatch(/\d|%|Ana|Bruno|obra|guardar/)
  expect(a.box.buscar(n => /carteira-cor-/.test(n.getAttribute('class') || ''))).toHaveLength(0)
  const rotulos = a.box.buscar(n => !!n.getAttribute('aria-label')).map(n => n.getAttribute('aria-label'))
  expect(rotulos.join(' ')).not.toMatch(/\d|Ana|Bruno/)
  await a.desenhar(false)
  expect(a.texto()).toContain('Salário: Ana')
})

it('quem não é do casal não vê nem busca nada', async () => {
  for (const papel of ['pessoa', 'equipe'] as const) {
    const a = await montar({ ctx: { familia: { id: 'f', papel } as Ctx['familia'] } })
    expect(a.texto()).toBe('')
    expect(a.recebimentos).not.toHaveBeenCalled()
  }
})

it('se uma leitura falha, avisa em vez de sugerir com conta incompleta', async () => {
  const a = await montar({
    api: {
      recebimentos: async () => {
        throw new Error('sem rede')
      },
    },
  })
  expect(a.texto()).toContain('Não foi possível buscar os números agora.')
  expect(a.texto()).not.toContain('guardar')
})
