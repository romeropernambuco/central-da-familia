import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { Api } from '../api/tipos'
import { apiExemplo } from '../api/exemplo'
import type { FuturoEntrada } from '../lib/futuro'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { RumoA2029 } from './RumoA2029'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as any

function entrada(extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [
      {
        id: 'd1',
        dono: 'Teste',
        valor: 20_000_000,
        mes: '2027-06',
        volta_de: 'nada',
        volta: 0,
        volta_mes: null,
        antecipado: null,
        volta_certa: false,
        situacao: 'pensando',
      },
    ],
    imoveis: [
      {
        id: 'A',
        dono: 'Teste',
        apelido: 'Imóvel fictício',
        valor: 80_000_000,
        uso: 'parado',
        aluguel_bruto: 0,
        custos_mes: 0,
        vacancia: '0',
        tem_contrato: false,
        contrato_ate: null,
        venda_valor: null,
        venda_mes: null,
        venda_contrato: false,
      },
    ],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_300_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      aliq_renda: '0.15',
      aliq_aluguel: '0.275',
      piso_meses: 6,
      teto_mes: 1_000_000,
      mes_reajuste: 1,
    },
    ...extra,
  }
}

async function montar(e: FuturoEntrada, extra: Partial<Ctx> = {}, mesa = true) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/planejamento', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const desejos = vi.fn(async () => [{ id: 'd1', nome: 'Barco fictício' }])
  const gravar = vi.fn()
  const api = {
    ...apiExemplo,
    config: async (_f: string, _k: string, padrao: unknown) => padrao,
    futuroEntradas: async () => ({ entrada: e, confirmar: [] }),
    membros: async () => [],
    desejos,
    desejoMudar: gravar,
    desejoCriar: gravar,
  } as unknown as Api
  const base = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
    ...extra,
  }
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  /** o cadastro mudou: o Rumo relê a entrada, como depois de salvar algo no app */
  const trocarEntrada = async (nova: FuturoEntrada) => {
    e = nova
    await desenhar({ api: { ...api }, versao: 1 })
  }
  const desenhar = (mais: object = {}) =>
    act(async () =>
      root.render(
        createElement(
          ContextoApp.Provider,
          { value: { ...base, ...mais } as unknown as Ctx },
          createElement(RumoA2029, { mesa }),
        ),
      ),
    )
  await desenhar()
  const bloco = () => box.buscar(n => n.getAttribute('data-bloco') === 'mesa-de-decisoes')[0]
  const texto = () => bloco().textContent.replace(/\s+/g, ' ')
  const numero = () => bloco().buscar(n => n.getAttribute('class') === 'mesa-numero')[0].textContent
  const botao = (t: string) => bloco().buscar(n => n.tagName === 'BUTTON' && n.textContent.includes(t))[0]
  const chave = (t: string) => bloco().buscar(n => n.getAttribute('role') === 'switch' && n.textContent.includes(t))[0]
  const tocar = async (n: NoTeste) => act(async () => n.click())
  const digitar = async (rotulo: string, valor: string) => {
    const campo = bloco().buscar(n => n.tagName === 'INPUT' && !!n.getAttribute('aria-label')?.includes(rotulo))[0]
    await act(async () => props(campo).onChange({ target: { value: valor } }))
  }
  const procurar = async () => {
    await tocar(botao('Qual o menor conjunto'))
    expect(texto()).toContain('Calculando')
    await vi.waitFor(async () => {
      await act(async () => {})
      expect(texto()).not.toContain('Calculando')
    }, 5_000)
  }
  return { box, bloco, texto, numero, botao, chave, tocar, digitar, procurar, desenhar, trocarEntrada, desejos, gravar }
}

it('sem nada ligado, mostra o mesmo número do Rumo a 2029', async () => {
  const a = await montar(entrada())
  const rumo = a.box.buscar(n => n.getAttribute('class') === 'rumo-resposta')[0].textContent
  const valor = rumo.match(/(faltam|sobram).*por mês/)![0]
  expect(a.numero()).toContain('No plano de hoje')
  expect(a.numero()).toContain(valor)
  expect(a.texto()).toContain('Barco fictício')
  const meses = a.bloco().buscar(n => n.tagName === 'OPTION')
  expect(meses.length).toBeGreaterThan(0)
  for (const m of meses) expect(m.textContent).toMatch(/^[a-z]{3}\/\d{2}$/)
})

it('ligar uma decisão muda 2029 na hora, e desligar volta ao plano', async () => {
  const a = await montar(entrada())
  const antes = a.numero()
  await a.tocar(a.chave('Adiar: Barco fictício'))
  expect(a.chave('Adiar').getAttribute('aria-checked')).toBe('true')
  expect(a.numero()).toContain('Com esta decisão')
  expect(a.numero()).not.toContain(antes.match(/(faltam|sobram).*por mês/)![0])
  await a.tocar(a.botao('Desligar tudo'))
  expect(a.numero()).toBe(antes)
  expect(a.gravar).not.toHaveBeenCalled()
})

it('valor que falta trava a chave e avisa; informado, entra na conta', async () => {
  const a = await montar(entrada())
  expect(a.texto()).toContain('Falta informar o aluguel.')
  expect(props(a.chave('Alugar')).disabled).toBe(true)
  await a.digitar('Aluguel por mês', '5000')
  expect(a.texto()).not.toContain('Falta informar o aluguel.')
  expect(props(a.chave('Alugar')).disabled).toBe(false)
  await a.tocar(a.chave('Alugar'))
  expect(a.numero()).toContain('Com esta decisão')
})

it('alugar e vender o mesmo imóvel não ficam ligados juntos', async () => {
  const a = await montar(entrada())
  await a.digitar('Aluguel por mês', '5000')
  await a.tocar(a.botao('Vender: Imóvel fictício'))
  await a.tocar(a.chave('Alugar'))
  await a.tocar(a.chave('Vender'))
  expect(a.chave('Vender').getAttribute('aria-checked')).toBe('true')
  expect(a.chave('Alugar').getAttribute('aria-checked')).toBe('false')
  expect(a.numero()).toContain('Com esta decisão')
})

it('o menor conjunto liga sozinho, e avisa quando nada fecha', async () => {
  const a = await montar(entrada())
  expect(a.numero()).toContain('faltam')
  await a.digitar('Quanto a menos por mês', '1')
  await a.procurar()
  expect(a.texto()).toContain('Nenhuma combinação')
  await a.digitar('Quanto a menos por mês', '9000')
  await a.procurar()
  expect(a.texto()).toContain('Já deixei ligado')
  expect(a.chave('Gastar menos').getAttribute('aria-checked')).toBe('true')
  expect(a.numero()).toContain('sobram')
})

it('guarda até 3 caminhos, compara e reabre um deles', async () => {
  const a = await montar(entrada())
  await a.tocar(a.chave('Adiar'))
  const comAdiar = a.numero()
  for (let i = 0; i < 3; i++) await a.tocar(a.botao('Guardar para comparar'))
  expect(a.texto()).toContain('Caminho 3')
  expect(a.botao('Guardar para comparar')).toBeUndefined()
  await a.tocar(a.botao('Desligar tudo'))
  await a.tocar(a.botao('Abrir na Mesa'))
  expect(a.numero()).toBe(comAdiar)
})

it('no lugar da outra: a troca mostra o efeito de verdade, mesmo quando piora', async () => {
  const a = await montar(entrada())
  await a.digitar('Aluguel por mês', '9000')
  await a.tocar(a.botao('Vender: Imóvel fictício'))
  await a.digitar('Valor da venda', '1000')
  await a.tocar(a.chave('Alugar'))
  const linha = a.bloco().buscar(n => n.tagName === 'LI' && n.textContent.includes('Vender: Imóvel'))[0]
  expect(linha.textContent).toContain('No lugar da outra: piora 2029')
})

it('valor digitado errado pede conferência, e não diz que falta', async () => {
  const a = await montar(entrada())
  await a.digitar('Aluguel por mês', '0')
  expect(a.texto()).toContain('Confira o valor digitado.')
  expect(a.texto()).not.toContain('Falta informar o aluguel.')
})

it('plano que já fecha: a busca não desliga o que a pessoa ligou', async () => {
  const e = entrada()
  const a = await montar({ ...e, parametros: { ...e.parametros, gasto_2029_hoje: 300_000 } })
  await a.tocar(a.chave('Adiar'))
  await a.procurar()
  expect(a.texto()).toContain('O plano de hoje já fecha')
  expect(a.chave('Adiar').getAttribute('aria-checked')).toBe('true')
})

it('cadastro mudou: a resposta da busca some, e o caminho reaberto bate com o cartão', async () => {
  const comAluguel = (centavos: number) => {
    const e = entrada()
    return { ...e, imoveis: [{ ...e.imoveis![0], uso: 'aluga' as const, aluguel_bruto: centavos }] }
  }
  const a = await montar(comAluguel(500_000))
  await a.tocar(a.chave('Alugar'))
  await a.tocar(a.botao('Guardar para comparar'))
  expect(a.texto()).toContain('5.000, mar/27')
  await a.procurar()
  expect(a.texto()).toMatch(/Nenhuma combinação|Já deixei ligado/)
  await a.trocarEntrada(comAluguel(900_000))
  expect(a.texto()).not.toMatch(/Nenhuma combinação|Já deixei ligado/)
  await a.tocar(a.botao('Abrir na Mesa'))
  const cartao = a.bloco().buscar(n => n.getAttribute('class') === 'mesa-caminho-numero')[0].textContent
  expect(a.numero()).toContain(cartao)
  await a.trocarEntrada({ ...comAluguel(900_000), imoveis: [] })
  expect(a.texto()).toContain('Uma decisão deste caminho não vale mais')
})

it('avisa que a compra de 2029 em diante já está descontada', async () => {
  const e = entrada()
  const a = await montar(entrada({ desejos: [...e.desejos, { ...e.desejos[0], id: 'd2', mes: '2029-05' }] }))
  expect(a.texto()).toContain('Uma compra marcada para 2029 ou depois já está descontada nesta conta.')
})

it('olho fechado esconde valores e nomes; ao abrir, as escolhas continuam', async () => {
  const a = await montar(entrada())
  await a.tocar(a.chave('Adiar'))
  await a.tocar(a.botao('Guardar para comparar'))
  const antes = a.numero()
  await a.desenhar({ oculto: true })
  const tudo = [a.bloco(), ...a.bloco().buscar(() => true)].flatMap(n => [n.textContent, ...n.atributos.values()])
  expect(tudo.join(' ')).not.toMatch(/fictício|R\$ ?\d|faltam|sobram|Adiar/)
  expect(a.texto()).toContain('Decisões e valores escondidos.')
  await a.desenhar()
  expect(a.numero()).toBe(antes)
})

it.each(['pessoa', 'equipe'])('papel %s não vê a Mesa nem busca os nomes', async papel => {
  const a = await montar(entrada(), { familia: { id: 'f', papel } as Ctx['familia'] })
  expect(a.box.textContent).toBe('')
  expect(a.desejos).not.toHaveBeenCalled()
})

it('sem o gasto de 2029 ou sem a opção ligada, a Mesa não aparece', async () => {
  const e = entrada()
  expect((await montar({ ...e, parametros: { ...e.parametros, gasto_2029_hoje: 0 } })).bloco()).toBeUndefined()
  expect((await montar(e, {}, false)).bloco()).toBeUndefined()
})
