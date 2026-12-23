import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { Api } from '../api/tipos'
import { apiExemplo } from '../api/exemplo'
import { esconderValores } from '../lib/olho'
import { DocumentoTeste, type NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { InformarSaldo } from '../telas/planejamento/SaldoConta'
import { MapaCarteira } from './MapaCarteira'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Família inventada, em 23/12/2026.
const aplicacao = (saldo: number, liquidez: 'diaria' | 'vencimento', vence_em: string | null = null) => ({
  id: `${saldo}`,
  saldo,
  liquidez,
  vence_em,
})
const CONFIG: Record<string, unknown> = {
  reserva_emergencia: { meses: 6, custoMes: 10000 },
  contas_ano: [{ id: 'iptu', nome: 'IPTU', valor: 3000, mes: 1, dia: 10, parcelas: 1, pagas: [] }],
}
const FATURAS = [
  { cartao_id: 'a', cartao: 'Azul', mes: '2026-12', vencimento: '2026-12-28', total: 7000, fechada: true },
  { cartao_id: 'b', cartao: 'Paga', mes: '2026-12', vencimento: '2026-12-29', total: 900, fechada: true },
]
const PAGAS = [{ cartao_id: 'b', mes: '2026-12', valor_banco: null, paga_em: '2026-12-20' }]
const saldoDe = (valor: number) => async () => [{ id: 's', nome: 'Conta', valor, conferidoEm: '2026-12-22' }]

async function montar(op: { config?: Record<string, unknown>; api?: Partial<Api>; ctx?: Partial<Ctx> } = {}) {
  vi.useFakeTimers({ now: new Date('2026-12-23T15:00:00Z'), toFake: ['Date'] })
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/carteira', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const config = { ...CONFIG, ...op.config }
  const guardadoHoje = vi.fn(async () => ({
    aplicacoes: [aplicacao(45000, 'diaria'), aplicacao(80000, 'vencimento', '2027-06-10')],
  }))
  const api = {
    ...apiExemplo,
    config: async (_f: string, k: string, padrao: unknown) => config[k] ?? padrao,
    guardadoHoje,
    faturas: async () => FATURAS,
    faturasBanco: async () => PAGAS,
    saldosConta: saldoDe(15000),
    ...op.api,
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    resumo: { livre_mes: 2000 },
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
    ...op.ctx,
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = async (oculto: boolean) => {
    esconderValores(oculto)
    const value = { ...ctx, oculto }
    await act(async () =>
      root.render(
        createElement(ContextoApp.Provider, { value }, createElement(MapaCarteira, { FolhaSaldo: InformarSaldo })),
      ),
    )
  }
  await desenhar(!!ctx.oculto)
  const bloco = (nome: string): NoTeste => box.buscar(n => n.getAttribute('data-bloco') === `mapa-${nome}`)[0]
  const texto = (nome: string) => bloco(nome).textContent.replace(/\s+/g, ' ')
  const comprar = async (valor: string) => {
    const campo = bloco('conta').buscar(n => n.getAttribute('aria-label') === 'Valor da compra')[0]
    const props = Object.entries(campo).find(([k]) => k.startsWith('__reactProps'))![1] as {
      onChange(e: { target: { value: string } }): void
    }
    await act(async () => props.onChange({ target: { value: valor } }))
  }
  return { box, bloco, texto, comprar, desenhar, guardadoHoje }
}

it('reserva: diz quantos meses aguenta e quanto falta, e a travada não conta', async () => {
  const a = await montar()
  expect(a.texto('reserva')).toContain('A reserva aguenta 4,5 de 6 meses. Faltam R$15.000.')
  expect(a.texto('reserva')).toContain('Travado até vencer: R$80.000')
  const barra = a.bloco('reserva').buscar(n => n.getAttribute('role') === 'img')[0]
  expect(barra.getAttribute('aria-label')).toBe('4,5 de 6 meses cobertos')
  expect(barra.buscar(n => n.tagName === 'SPAN')).toHaveLength(6)
})

it('reserva sem o custo do mês: pede para informar e não mostra zero', async () => {
  const a = await montar({ config: { reserva_emergencia: {} } })
  expect(a.texto('reserva')).toContain('Falta informar quanto custa um mês protegido')
  expect(a.texto('reserva')).not.toContain('aguenta 0')
  expect(a.bloco('reserva').buscar(n => n.getAttribute('role') === 'img')).toHaveLength(0)
})

it('reserva: se a leitura falha, avisa e oferece tentar de novo', async () => {
  const a = await montar({
    api: {
      guardadoHoje: async () => {
        throw new Error('sem rede')
      },
    },
  })
  expect(a.texto('reserva')).toContain('Não foi possível buscar')
  expect(a.texto('reserva')).toContain('Tentar de novo')
})

it('olho fechado → aberto → fechado: nenhum número, nome de conta, barra ou rótulo fica na tela', async () => {
  const a = await montar({ ctx: { oculto: true } })
  const fechado = () => {
    expect(a.box.textContent).toContain('Valores escondidos')
    expect(a.box.textContent).not.toMatch(/\d|IPTU|Azul|livres|completa/)
    expect(a.box.buscar(n => n.getAttribute('role') === 'img')).toHaveLength(0)
    expect(a.box.buscar(n => /\d/.test(n.getAttribute('aria-label') || ''))).toHaveLength(0)
    expect(a.box.buscar(n => (n.getAttribute('class') || '').includes('mapa-cor-'))).toHaveLength(0)
  }
  fechado()
  await a.desenhar(false)
  expect(a.box.textContent).toMatch(/IPTU/)
  expect(a.box.textContent).toMatch(/4,5 de 6 meses/)
  await a.desenhar(true)
  fechado()
})

it('quem não é do casal não vê o mapa nem busca os dados', async () => {
  for (const papel of ['pessoa', 'equipe'] as const) {
    const a = await montar({ ctx: { familia: { id: 'f', papel } as Ctx['familia'] } })
    expect(a.box.textContent).toBe('')
    expect(a.guardadoHoje).not.toHaveBeenCalled()
  }
})

it('conta: diz quanto está livre, e a fatura já paga não entra', async () => {
  const a = await montar()
  // 15.000 − faturas 7.000 − IPTU 3.000 − dia a dia 2.000
  expect(a.texto('conta')).toContain('Quase tudo já tem. R$3.000 estão livres.')
  expect(a.texto('conta')).toContain('Azul, 28/12/2026: R$7.000')
  expect(a.texto('conta')).not.toContain('Paga')
})

it('conta: se as partes passam do saldo, diz quanto falta', async () => {
  const a = await montar({ api: { saldosConta: saldoDe(10000) } })
  expect(a.texto('conta')).toContain('ainda faltam R$2.000')
  expect(a.texto('conta')).toContain('LivreR$0')
})

it('conta sem saldo: "falta informar", nunca zero, e sem simulação', async () => {
  for (const api of [{ saldosConta: undefined, salvarSaldoConta: undefined }, { saldosConta: async () => [] }]) {
    const a = await montar({ api })
    expect(a.texto('conta')).toContain('Falta informar o saldo da conta. Já têm dono R$12.000.')
    expect(a.texto('conta')).not.toContain('Livre')
    expect(a.texto('conta')).not.toContain('E se eu gastar')
  }
})

it('conta na versão da família: sem o cadastro ligado, explica e não oferece o botão', async () => {
  const a = await montar({ api: { saldosConta: undefined, salvarSaldoConta: undefined } })
  expect(a.texto('conta')).toContain('ainda não está ligado nesta versão')
  expect(a.texto('conta')).not.toContain('Informar o saldo')
})

it('conta: se as faturas falham, avisa em vez de contar sem elas', async () => {
  const a = await montar({
    api: {
      faturas: async () => {
        throw new Error('sem rede')
      },
    },
  })
  expect(a.texto('conta')).toContain('Não foi possível buscar')
  expect(a.texto('conta')).not.toContain('livres')
})

it('compra simulada: cabe no livre, tira de outras partes ou não cabe na conta', async () => {
  const a = await montar()
  await a.comprar('1000')
  expect(a.texto('conta')).toContain('Calculando o efeito em 2029')
  await act(async () => new Promise(r => setTimeout(r, 120)))
  expect(a.texto('conta')).toContain('Cabe no que está livre. Sobram R$2.000 livres.')
  expect(a.texto('conta')).toContain('Em 2029, a família perde cerca de')
  await a.comprar('6000')
  expect(a.texto('conta')).toContain('do livre: R$3.000do dia a dia: R$2.000das contas com data: R$1.000')
  await a.comprar('16000')
  expect(a.texto('conta')).toContain('Não cabe. Faltam R$1.000 na conta.')
})

it('mudar a reserva de emergência não muda quanto a família pode gastar hoje', async () => {
  await montar()
  const fid = (await apiExemplo.sessao())!.familias[0].id
  const antes = JSON.stringify(await apiExemplo.resumoHoje(fid))
  await apiExemplo.salvarConfig(fid, 'reserva_emergencia', { meses: 12, custoMes: 50000 })
  expect(await apiExemplo.config(fid, 'reserva_emergencia', null)).toEqual({ meses: 12, custoMes: 50000 })
  expect(JSON.stringify(await apiExemplo.resumoHoje(fid))).toBe(antes)
})
