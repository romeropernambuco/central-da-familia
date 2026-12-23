import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import { rascunhos } from '../app/rascunhos'
import type { FuturoEntrada } from '../lib/futuro'
import { hojeRecife } from '../lib/formato'
import { esconderValores } from '../lib/olho'
import { DocumentoTeste, type NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { ViagemDaFamilia } from './ViagemDaFamilia'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  rascunhos.clear()
  esconderValores(false)
  vi.unstubAllGlobals()
})

// Família inventada, em centavos.
const PLANO: FuturoEntrada = {
  hoje: '2026-12-23',
  saldo_caixa: 20_000_000,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 300_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
    aliq_proj: '0.225',
    piso_meses: 6,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
}
const VIAGEM_MARCADA = {
  id: 'v',
  nome: 'Praia Inventada',
  mes: `${Number(hojeRecife().slice(0, 4)) + 1}-10`,
  compra: `${Number(hojeRecife().slice(0, 4)) + 1}-01`,
  pacote: 3000,
  parcelas: 3,
  custos_la: 1200,
  situacao: 'planejando',
}
type Props = { onChange(e: { target: { value: string } }): void; onSubmit(e: { preventDefault(): void }): void }
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as Props

interface Opcoes {
  plano?: FuturoEntrada | null
  config?: Record<string, unknown>
  papel?: string
  falhaAoSalvar?: boolean
  futuroFalha?: boolean
}
async function montar(op: Opcoes = {}) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const guardado: Record<string, unknown> = { ...op.config }
  const config = vi.fn(async (_f: string, k: string, padrao: unknown) => guardado[k] ?? padrao)
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => {
    if (op.falhaAoSalvar) throw new Error('sem internet')
    guardado[k] = v
  })
  const futuroEntradas = vi.fn(async () => {
    if (op.futuroFalha) throw new Error('sem internet')
    return { entrada: op.plano === undefined ? PLANO : op.plano, confirmar: [] }
  })
  const toast = vi.fn()
  const api = { config, salvarConfig, futuroEntradas }
  const familia = { id: 'ficticia', membroId: 'm', papel: op.papel ?? 'casal' }
  const tentar = async (f: () => Promise<unknown>) =>
    f().then(
      () => true,
      () => false,
    )
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = async (oculto = false) => {
    esconderValores(oculto)
    const value = { api, familia, versao: 0, oculto, toast, tentar } as unknown as Ctx
    await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(ViagemDaFamilia))))
    await act(async () => {})
  }
  await desenhar()
  const campo = (rotulo: string) =>
    box.buscar(n => n.tagName === 'INPUT' && n.getAttribute('aria-label')?.startsWith(rotulo) === true)[0]
  const digitar = async (rotulo: string, value: string) => {
    await act(async () => props(campo(rotulo)).onChange({ target: { value } }))
  }
  const botao = (texto: string) => box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === texto)[0]
  const enviar = async (texto: string) => {
    let no: NoTeste | null = botao(texto)
    while (no && no.tagName !== 'FORM') no = no.parentNode
    await act(async () => props(no!).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  const viagem = async (valor: string, parcelas: string, depois = '') => {
    await digitar('Quanto custa', valor)
    await digitar('Em quantas vezes', parcelas)
    await digitar('Preço daqui', depois)
    await enviar('Calcular a viagem')
  }
  const cofrinho = async (meta: string, ja: string, porMes: string) => {
    await digitar('Meta do cofrinho', meta)
    await digitar('Quanto já têm', ja)
    await digitar('Quanto guardar', porMes)
  }
  const texto = () => box.textContent.replace(/\s+/g, ' ')
  return { box, desenhar, campo, digitar, botao, enviar, viagem, cofrinho, texto, api, toast }
}

it('começa vazia: nenhum número de exemplo, e o preço do cruzeiro falta informar', async () => {
  const a = await montar()
  const valores = a.box.buscar(n => n.tagName === 'INPUT').map(n => (n as unknown as { value?: string }).value ?? '')
  expect(valores).toHaveLength(7)
  expect(valores.join('')).toBe('')
  expect(a.texto()).toContain('Preço médio de um cruzeiro: falta informar.')
  expect(a.texto()).toContain('Digitem quanto custa')
})

it('compara as três saídas, destaca a melhor e diz o que acontece se não viajarem', async () => {
  const a = await montar()
  await a.viagem('20000', '10')
  expect(a.texto()).toMatch(/Esperem 6 meses\. Cabe em julho de 2027 e tira R\$ \d+ por mês de 2029/)
  expect(a.texto()).toMatch(/Pagar agora.*Parcelar.*Esperar 6 meses ?Menos tira/)
  expect(a.texto()).toMatch(/Se não viajarem: 2029 não perde nada.*R\$ 20\.000 de hoje viram cerca de/)
})

it('à vista: só duas saídas; 13 parcelas, vazio e zero pedem para corrigir', async () => {
  const a = await montar()
  await a.enviar('Calcular a viagem')
  expect(a.texto()).toContain('Falta informar quanto custa a viagem.')
  await a.viagem('0', '1')
  expect(a.texto()).toContain('precisa ser maior que zero')
  await a.viagem('20000', '13')
  expect(a.texto()).toContain('as parcelas: de 1 a 12')
  await a.viagem('20000', '1')
  expect(a.box.buscar(n => n.getAttribute('class')?.startsWith('vf-saida ') === true)).toHaveLength(2)
  await a.viagem('999999999', '1')
  expect(a.texto()).toContain('Número grande demais')
})

it('mudou o número depois de calcular: a resposta antiga sai da tela', async () => {
  const a = await montar()
  await a.viagem('20000', '10')
  await a.digitar('Quanto custa', '90000')
  expect(a.texto()).toContain('Vocês mudaram os números.')
  expect(a.texto()).not.toContain('Se não viajarem')
})

it('não cabe: diz e não destaca saída nenhuma', async () => {
  const a = await montar()
  await a.viagem('5000000', '12')
  expect(a.texto()).toContain('Ainda não cabe.')
  expect(a.texto()).not.toContain('Menos tira')
})

it('avisa que 2029 já falta mesmo sem a viagem', async () => {
  expect((await montar()).texto()).toMatch(/Mesmo sem esta viagem, já faltam R\$ [\d.]+ por mês em 2029/)
})

it('teto: dentro do limite escolhido, diz o que segura e se a viagem fica dentro', async () => {
  const a = await montar()
  await a.enviar('Calcular o teto')
  expect(a.texto()).toContain('Falta informar o limite por mês.')
  await a.viagem('20000', '10')
  await a.digitar('Tirar de 2029', '30')
  await a.enviar('Calcular o teto')
  expect(a.texto()).toMatch(/é o teto, esperando 6 meses\. ?Acima disso, a viagem tira mais de R\$ 30 por mês/)
  expect(a.texto()).toContain('A viagem de vocês passa do teto.')
  await a.digitar('Tirar de 2029', '5000')
  expect(a.texto()).toContain('Vocês mudaram os números. Toquem em Calcular o teto.')
  await a.enviar('Calcular o teto')
  expect(a.texto()).toContain('A viagem de vocês fica dentro.')
  expect(a.texto()).toContain('Acima disso, falta dinheiro para a reserva de 6 meses de gastos.')
})

it('pergunte à viagem: abre uma resposta por vez e fecha no segundo toque', async () => {
  const a = await montar()
  await a.viagem('20000', '10')
  await act(async () => a.botao('E se a viagem custar 10% menos?').click())
  expect(a.texto()).toContain('A viagem sairia por R$ 18.000')
  await act(async () => a.botao('E se fizermos a viagem e o cruzeiro?').click())
  expect(a.texto()).toContain('Falta o cofrinho encher.')
  expect(a.texto()).not.toContain('A viagem sairia por')
  await act(async () => a.botao('E se fizermos a viagem e o cruzeiro?').click())
  expect(a.texto()).not.toContain('Falta o cofrinho encher.')
})

it('cofrinho: diz o mês em que enche, quanto custa e como antecipar', async () => {
  const a = await montar()
  await a.cofrinho('10000', '2000', '1000')
  expect(a.texto()).toMatch(/Em agosto de 2027\. ?Usar os R\$ 10\.000 nesse mês tira R\$ \d+ por mês/)
  expect(a.texto()).toMatch(/Dá para antecipar\?.*Guardem R\$ [\d.]+ por mês, R\$ [\d.]+ a mais/)
  const rotulo = a.box.buscar(n => n.getAttribute('role') === 'img')[0].getAttribute('aria-label')
  expect(rotulo).toBe('O cofrinho chega à meta em agosto de 2027')
})

it('cofrinho que nunca enche: diz isso e quanto precisaria', async () => {
  const a = await montar()
  await a.cofrinho('50000', '', '0')
  expect(a.texto()).toContain('Não enche até dezembro de 2028.')
  expect(a.texto()).toMatch(/Quanto precisa guardar para encher em:.*Guardem R\$/)
})

it('guardar o cofrinho: vai em reais para a configuração, e desfazer volta ao que era', async () => {
  const a = await montar({ config: { cofrinho_oportunidade: { meta: 8000, ja: 0, porMes: 500 } } })
  expect((a.campo('Meta do cofrinho') as unknown as { value: string }).value).toBe('8.000')
  await a.cofrinho('10000', '2000', '1000,5')
  await a.enviar('Guardar o cofrinho')
  const novo = { meta: 10000, ja: 2000, porMes: 1000.5 }
  expect(a.api.salvarConfig).toHaveBeenLastCalledWith('ficticia', 'cofrinho_oportunidade', novo)
  expect(a.botao('Cofrinho guardado')).toBeDefined()
  await act(async () => a.toast.mock.calls[0][1]())
  expect(a.api.salvarConfig.mock.lastCall![2]).toEqual({ meta: 8000, ja: 0, porMes: 500 })
})

it('sem internet ao guardar: o que foi digitado continua no campo', async () => {
  const a = await montar({ falhaAoSalvar: true })
  await a.cofrinho('10000', '', '1000')
  await a.enviar('Guardar o cofrinho')
  expect(a.toast).not.toHaveBeenCalled()
  expect((a.campo('Meta do cofrinho') as unknown as { value: string }).value).toBe('10.000')
  expect(a.botao('Guardar o cofrinho')).toBeDefined()
})

it('cada viagem com destino mostra o cofrinho que já tem', async () => {
  const a = await montar({ config: { viagens: [VIAGEM_MARCADA, { ...VIAGEM_MARCADA, id: 'f', situacao: 'feita' }] } })
  expect(a.texto().match(/Praia Inventada/g)).toHaveLength(1)
  expect(a.texto()).toMatch(/Praia Inventada ?R\$ [\d,.]+ por mês até outubro/)
})

it('olho fechado: nenhum valor, nome, mês, gráfico ou recomendação', async () => {
  const a = await montar({ config: { viagens: [VIAGEM_MARCADA] } })
  await a.viagem('20000', '10')
  await a.digitar('Tirar de 2029', '30')
  await a.enviar('Calcular o teto')
  await a.cofrinho('10000', '2000', '1000')
  await act(async () => a.botao('E se a viagem custar 10% menos?').click())
  await a.desenhar(true)
  expect(a.texto()).not.toMatch(/R\$ \d|Praia|20\d\d ?,|de 202[678]|Menos tira|Esperem|faltam|Cabe/)
  expect(a.texto()).toContain('Gráfico escondido.')
  expect(a.texto()).toContain('Resposta escondida.')
  expect(a.box.buscar(n => ['svg', 'SELECT'].includes(n.tagName) || n.getAttribute('role') === 'img')).toHaveLength(0)
  const campos = a.box.buscar(n => n.tagName === 'INPUT').map(n => (n as unknown as { value?: string }).value ?? '')
  expect(campos.join('')).toBe('')
  const rotulos = a.box.buscar(n => !!n.getAttribute('aria-label')).map(n => n.getAttribute('aria-label'))
  expect(rotulos.join(' ')).not.toMatch(/R\$|\d{5}|Praia|chega à meta/)
  await a.desenhar(false)
  expect(a.texto()).toContain('Esperem 6 meses.')
})

it.each(['pessoa', 'equipe'])('papel %s: não vê nem busca nada', async papel => {
  const a = await montar({ papel })
  expect(a.texto()).toBe('')
  expect(a.api.config).not.toHaveBeenCalled()
  expect(a.api.futuroEntradas).not.toHaveBeenCalled()
})

it('plano incompleto ou sem internet: diz o que houve, sem inventar', async () => {
  expect((await montar({ plano: null })).texto()).toContain('Falta informar os números de 2029')
  const a = await montar({ futuroFalha: true })
  expect(a.texto()).toContain('Não foi possível buscar os números de 2029.')
  expect(a.botao('Tentar de novo')).toBeDefined()
})
