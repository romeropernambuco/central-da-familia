import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import { hojeRecife, mesAnterior } from '../lib/formato'
import { posicao } from '../lib/frasesDoPulso'
import { futuro, type FuturoEntrada } from '../lib/futuro'
import { esconderValores } from '../lib/olho'
import { mesMais } from '../lib/plano'
import { tirarFoto, type Fotos } from '../lib/pulso2029'
import { numerosRumo2029 } from '../lib/rumo2029'
import { DocumentoTeste, type NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { PulsoEPlano } from './PulsoEPlano'

const h = vi.hoisted(() => ({ ent: null as unknown }))
vi.mock('../app/useDados2', () => ({
  useFuturo: () => ({ ent: h.ent, saida: null, estado: 'ok', motivo: '', atualizar() {} }),
}))
vi.mock('../lib/formato', async original => ({
  ...(await original<typeof import('../lib/formato')>()),
  hojeRecife: () => '2026-12-20',
}))

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

const HOJE = hojeRecife()
const MES = HOJE.slice(0, 7)
const ANTES = mesAnterior(MES)
const QUE_VEM = mesMais(MES, 1)
// Família inventada, em centavos.
const entrada = (hoje: string, saldo_caixa: number): FuturoEntrada => ({
  hoje,
  saldo_caixa,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  parametros: {
    mes_base: MES,
    virada: '2029-01',
    gasto_2029_hoje: 1_500_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.14', 2027: '0.12', 2028: '0.10' },
    ipca_ano: { 2026: '0.045', 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    piso_meses: 6,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
})
const FOTO_ANTES: Fotos = { [ANTES]: tirarFoto(entrada(`${ANTES}-20`, 9_000_000))! }

type Op = {
  fotos?: unknown
  plano?: unknown
  oculto?: boolean
  papel?: string
  vazio?: boolean
  confirmar?: string[]
  falhaAoSalvar?: boolean
  falhaAoLer?: string
  /** gastos anotados em dezembro, em reais (o limite do mês é 1.000) */ gastos?: number[]
  falhaNosGastos?: boolean
}
async function montar(op: Op = {}) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  h.ent = { entrada: entrada(HOJE, 5_000_000), confirmar: op.confirmar ?? [] }
  const cheio = !op.vazio
  const banco: Record<string, unknown> = {
    pulso_2029: op.fotos,
    plano_mes: op.plano,
    contas_fixas: cheio ? [{ id: 'net', nome: 'Internet Veloz', valor: 123, dia: 12 }] : undefined,
    casa_folha: cheio ? { pessoas: [{ id: 'p', nome: 'Lia', salario: 1800 }] } : undefined,
    // o salário deste mês já foi anotado: sem o dia dele, é o que deixa o mês fechar
    entradas: cheio ? [{ data: `${MES}-05`, valor: 7000, destino: 'renda' }] : undefined,
    rendas: cheio ? [{ id: 's', nome: 'Salário do Beto', valor: 7000 }] : undefined,
  }
  const config = vi.fn(async (_f: string, k: string, padrao: unknown) => {
    if (op.falhaAoLer === k) throw Error('sem leitura')
    return banco[k] ?? padrao
  })
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => {
    if (op.falhaAoSalvar) throw Error('sem gravação')
    banco[k] = v
  })
  const faturas = vi.fn(async () =>
    cheio
      ? [
          {
            cartao_id: 'k',
            cartao: 'Cartão Azul',
            mes: QUE_VEM,
            vencimento: `${QUE_VEM}-08`,
            total: 900,
            fechada: true,
          },
        ]
      : [],
  )
  esconderValores(!!op.oculto)
  const value = {
    api: {
      config,
      salvarConfig,
      faturas,
      faturasBanco: async () => [],
      cartoes: async () => [],
      saldosConta: async () => [{ id: 'c', nome: 'Conta', valor: 50_000, conferidoEm: HOJE }],
      lancamentos: async (_f: string, mes: string) => {
        if (op.falhaNosGastos) throw Error('sem leitura')
        return mes === MES ? (op.gastos ?? [1000]).map((valor, i) => ({ id: String(i), valor, data: `${MES}-10` })) : []
      },
    },
    familia: { id: 'ficticia', membroId: 'm', papel: op.papel ?? 'casal' },
    versao: 0,
    oculto: !!op.oculto,
    toast() {},
    tentar: async (f: () => Promise<unknown>) =>
      f().then(
        () => true,
        () => false,
      ),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = async () => {
    // valor novo a cada vez: força o redesenho, como quando outra parte do app muda
    const ctx = { ...value } as Ctx
    await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, createElement(PulsoEPlano))))
    for (let i = 0; i < 4; i++) await act(async () => {})
  }
  await desenhar()
  const clicar = async (texto: string) => {
    const b = box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === texto)[0]
    await act(async () => b.click())
  }
  const gravadas = (chave: string) => salvarConfig.mock.calls.filter(c => c[1] === chave).map(c => c[2])
  return { box, desenhar, clicar, gravadas, config, faturas, texto: () => box.textContent.replace(/\s+/g, ' ') }
}
const atributos = (box: NoTeste) => box.buscar(() => true).flatMap(n => [...n.atributos.values()])

it('primeiro mês: diz que ainda não compara, mostra a posição e guarda a foto uma vez só', async () => {
  const a = await montar()
  expect(a.texto()).toContain('Falta informar: começo a comparar no mês que vem.')
  expect(a.texto()).toMatch(/Hoje faltam R\$ [\d.]+ por mês/)
  expect(a.texto()).not.toContain('O que empurrou')
  await a.desenhar()
  await a.desenhar()
  expect(a.gravadas('pulso_2029')).toHaveLength(1)
  expect(Object.keys(a.gravadas('pulso_2029')[0] as object)).toEqual([MES])
  expect(a.texto()).toContain('guardada no dia 20')
})

it('segundo mês: compara, e as partes na tela somam a diferença', async () => {
  const a = await montar({ fotos: FOTO_ANTES })
  expect(a.texto()).toMatch(/2029 piorou R\$ [\d.]+ por mês/)
  expect(a.texto()).toContain('O que empurrou 2029 desde novembro?')
  const n = (s: string) => Number(s.replace(/\D/g, '')) * (s.includes('−') ? -1 : 1)
  const forcas = a.box.buscar(x => x.tagName === 'UL' && x.getAttribute('class') === 'pulso-forcas')[0]
  const valores = forcas.childNodes.map(li => n(li.childNodes[1].textContent))
  const piorou = a.texto().match(/2029 piorou (R\$ [\d.]+)/)![1]
  expect(valores.reduce((s, v) => s + v, 0)).toBe(-n(piorou))
  const foto = a.gravadas('pulso_2029')[0] as Fotos
  expect(foto[ANTES]).toEqual(FOTO_ANTES[ANTES]) // o mês fechado fica como estava
})

it('o número principal é o do Plano 2029; só a comparação conta o mês inteiro', async () => {
  const numero = async (gastos: number[]) => (await montar({ fotos: FOTO_ANTES, gastos })).texto()
  const quadro = (e: FuturoEntrada) => Math.round(numerosRumo2029(futuro(e), e).falta_com_margem! / 100)
  const agora = `Agora ${posicao(quadro(entrada(HOJE, 5_000_000)))}.`.replace(/\s+/g, ' ')
  expect(await numero([1000])).toContain(agora)
  expect(await numero([10])).toContain(agora) // ainda faltam R$ 990 para gastar: a comparação sabe, o número não muda
})

it('falta dado do mês: diz qual, mostra a posição e não fala em melhora nem piora', async () => {
  const a = await montar({ fotos: FOTO_ANTES, gastos: [] })
  expect(a.texto()).toContain('Falta informar os gastos deste mês.')
  expect(a.texto()).toMatch(/a conta diz que faltam R\$ [\d.]+ por mês/)
  expect(a.texto()).not.toMatch(/melhorou R|piorou R|O que empurrou/)
  expect(a.gravadas('pulso_2029')).toEqual([])
  const b = await montar({ fotos: FOTO_ANTES, falhaNosGastos: true })
  expect(b.texto()).toContain('Não consegui ler o mês para comparar.')
  expect(b.gravadas('pulso_2029')).toEqual([])
})

it('virou o mês: o plano aprovado continua à vista, junto com o do mês que vem', async () => {
  const guardado = {
    [MES]: { aprovado: { dia: `${ANTES}-20`, tarefas: ['conta:net', 'guia', 'salario:p'] }, dias: {}, fora: {} },
  }
  const a = await montar({ plano: guardado })
  expect(a.texto()).toContain('Plano de dezembro')
  expect(a.texto()).toContain('Plano aprovado: 3 coisas em dezembro.')
  expect(a.texto()).toContain('Os dias marcados já passaram.')
  expect(a.texto()).toContain('Plano de janeiro')
  await a.clicar('Aprovar o plano') // só o de janeiro ainda pede aprovação
  const salvo = a.gravadas('plano_mes')[0] as Record<string, unknown>
  expect(salvo[MES]).toEqual(guardado[MES])
  expect(Object.keys(salvo).sort()).toEqual([MES, QUE_VEM])
  expect((await montar()).texto()).not.toContain('Plano de dezembro')
})

it('mês que já tem foto: não grava de novo', async () => {
  const a = await montar({ fotos: { ...FOTO_ANTES, [MES]: tirarFoto(entrada(`${MES}-02`, 1))! } })
  await a.desenhar()
  expect(a.gravadas('pulso_2029')).toEqual([])
  expect(a.texto()).toContain('guardada no dia 2.')
})

it('se a gravação falha, não entra em laço; se a leitura falha, nem tenta', async () => {
  const a = await montar({ falhaAoSalvar: true })
  await a.desenhar()
  expect(a.gravadas('pulso_2029')).toHaveLength(1)
  const b = await montar({ falhaAoLer: 'pulso_2029' })
  expect(b.gravadas('pulso_2029')).toEqual([])
})

it('com saldo que ninguém informou, não guarda foto e diz o que falta', async () => {
  const a = await montar({ confirmar: ['dinheiro parado na conta (por ora, R$ 0)'] })
  expect(a.gravadas('pulso_2029')).toEqual([])
  expect(a.texto()).toContain('Falta informar o saldo da conta.')
})

it('pergunta responde e o botão da decisão abre o Orçamento sem valor', async () => {
  const a = await montar({ fotos: FOTO_ANTES })
  await a.clicar('Qual é a menor mudança que resolve?')
  expect(a.texto()).toMatch(/Gastar R\$ [\d.]+ a menos por mês\.Já basta/)
  const link = a.box.buscar(n => n.tagName === 'A' && n.textContent === 'Ver o Orçamento')[0]
  expect(link.getAttribute('href')).toBe('#/orcamento?secao=orcamento')
})

it('plano: mostra dia, quem cuida e valor; aprovar guarda e não mexe em mais nada', async () => {
  const a = await montar()
  expect(a.texto()).toContain('Plano de janeiro')
  expect(a.texto()).toContain('4 coisas para fazer em janeiro. Falta aprovar.')
  expect(a.texto()).toContain('Aprovem até 25 de dezembro.')
  expect(a.texto()).toMatch(/Pagar a fatura do cartão Cartão Azul: R\$ 900Quem cuida: Analista de Cartão/)
  expect(a.texto()).toContain('O dia em que entra Salário do Beto.')
  await a.clicar('Aprovar o plano')
  const guardado = a.gravadas('plano_mes')[0] as Record<string, { aprovado: { dia: string; tarefas: string[] } }>
  expect(guardado[QUE_VEM].aprovado).toEqual({ dia: HOJE, tarefas: ['salario:p', 'guia', 'fatura:k', 'conta:net'] })
  expect(JSON.stringify(guardado)).not.toMatch(/Lia|Internet|900/)
  expect(a.texto()).toContain('Plano aprovado: 4 coisas em janeiro.')
  expect(a.box.buscar(n => n.textContent === 'Aprovar o plano')).toEqual([])
})

it('mudar: tirar uma tarefa e trocar o dia desfazem a aprovação', async () => {
  const a = await montar()
  await a.clicar('Aprovar o plano')
  await a.clicar('Mudar')
  await a.clicar('Tirar')
  expect(a.texto()).toContain('3 coisas para fazer em janeiro. Falta aprovar.')
  expect(a.texto()).toContain('Fora do plano.')
  await a.clicar('Pôr de volta')
  expect(a.texto()).toContain('4 coisas para fazer em janeiro.')
  const dia = a.box.buscar(n => n.tagName === 'SELECT' && !!n.getAttribute('aria-label')?.includes('fatura'))[0]
  Object.assign(dia, { value: '10' })
  const raiz = a.box as unknown as { ouvintes: Map<string, ((e: object) => void)[]> }
  await act(async () => raiz.ouvintes.get('change')!.forEach(f => f({ type: 'change', target: dia, bubbles: true })))
  expect(a.texto()).toContain('Passa do vencimento, dia 8.')
})

it('sem dados: diz o que falta informar e onde, sem inventar tarefa', async () => {
  const a = await montar({ vazio: true })
  expect(a.texto()).toContain('Ainda não há nada com data para janeiro.')
  expect(a.texto()).toContain('As contas da casa e o dia de cada uma.')
  expect(a.box.buscar(n => n.tagName === 'A' && n.textContent.startsWith('Informar')).length).toBe(3)
  expect(a.box.buscar(n => n.textContent === 'Aprovar o plano')).toEqual([])
})

it('leitura que falha não vira "nada a fazer"', async () => {
  const a = await montar({ falhaAoLer: 'contas_fixas' })
  expect(a.texto()).toContain('Não consegui montar o plano agora.')
  expect(a.texto()).not.toContain('Ainda não há nada')
})

it('olho fechado: o Pulso inteiro coberto e o plano sem nome nem valor, também nos rótulos', async () => {
  const a = await montar({ fotos: FOTO_ANTES, oculto: true })
  await a.clicar('Mudar')
  expect(a.texto()).toContain('Valores escondidos.')
  const tudo = [a.texto(), ...atributos(a.box)].join(' | ')
  expect(tudo).not.toMatch(/piorou|melhorou|faltam|empurrou|decisão|Pergunte|%/)
  expect(tudo).not.toMatch(/Lia|Beto|Internet|Azul/)
  expect(tudo).not.toMatch(/R\$\s\d/)
})

it.each(['pessoa', 'equipe'])('papel %s: não vê o bloco e nada é lido nem gravado', async papel => {
  const a = await montar({ papel })
  expect(a.texto()).toBe('')
  expect(a.config).not.toHaveBeenCalled()
  expect(a.faturas).not.toHaveBeenCalled()
  expect(a.gravadas('pulso_2029')).toEqual([])
})
