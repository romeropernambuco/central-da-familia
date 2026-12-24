import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { desfazer } from '../../api/desfazer'
import { apiExemplo, reiniciarExemplo } from '../../api/exemplo'
import { protegerApi } from '../../api/protegida'
import type { Api, DesejoTela, NovoDesejo } from '../../api/tipos'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { esquecerPrevisao } from '../../app/usePrevisaoDaCaixa'
import { arrumarDesejo } from '../../lib/edicaoDoDesejo'
import { faltaEm2029, fraseDaFalta } from '../../lib/efeitoDoDesejo'
import type { FuturoEntrada } from '../../lib/futuro'
import { entradaDoCenario } from '../../lib/futuroReceitas'
import { invalidarDados } from '../../lib/invalidacao'
import { montarMesa } from '../../lib/mesaDecisoes'
import { esconderValores } from '../../lib/olho'
import { ligarCaixa } from '../../lib/previsaoDaCaixa'
import { lerProjecaoCrua } from '../../lib/projecao'
import { DocumentoTeste, type NoTeste } from '../escritorio/numeros.dom-teste'
import { Desejos } from './Desejos'
import { desejoDoMotor } from '../../componentes/frasesDoDesejo'

const falso = vi.hoisted(() => ({ ler: vi.fn(), ligada: false }))
vi.mock('../../api/caixa', async original => ({
  ...(await original<typeof import('../../api/caixa')>()),
  lerProjecao: falso.ler,
  caixaLigada: () => falso.ligada,
}))

// Família inventada: tem R$ 15.000, gasta R$ 1.000 por mês e recebe R$ 50.000 em outubro de 2027.
type Mudanca = Parameters<NonNullable<Api['desejoMudar']>>[2]
const roots: Root[] = []
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00-03:00') })
  reiniciarExemplo()
  falso.ligada = false
  esquecerPrevisao()
})
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const desejo = (id: string, nome: string, extra: Partial<DesejoTela> = {}): DesejoTela => ({
  id,
  nome,
  dono_membro: 'm',
  dono_nome: 'Teste',
  meu: true,
  valor: 12000,
  mes: '2027-03',
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...extra,
})
const plano = (lista: DesejoTela[]): FuturoEntrada => ({
  hoje: '2026-12-23',
  saldo_caixa: 1_500_000,
  aplicacoes: [],
  recebimentos: [
    { id: 'r', dono: '', valor: 5_000_000, mes_previsto: '2027-10', mes_novo: null, certo: true, recebido: false },
  ],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: lista
    .filter(d => d.situacao === 'pensando' || d.situacao === 'combinado')
    .map(d => desejoDoMotor(d, d.id, d.dono_membro)),
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 100_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
    aliq_proj: '0.225',
    piso_meses: 1,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
})
const limpa = (s: string) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ')

async function abrir(
  inicial: DesejoTela[],
  op: { papel?: string; oculto?: boolean; config?: Record<string, unknown>; limite?: number; semLista?: boolean } = {},
) {
  const doc = Object.assign(new DocumentoTeste(), { getElementById: () => null, querySelector: () => null })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('location', { hash: '#/desejos', search: '', pathname: '/', href: 'http://localhost/#/desejos' })
  const oculto = !!op.oculto
  esconderValores(oculto)
  // banco de mentira, na memória, atrás da mesma proteção do app (é ela que relê 2029 e guarda o Desfazer)
  let lista = inicial
  const gravou = vi.fn()
  const configurou = vi.fn()
  const guardado: Record<string, unknown> = { ...op.config }
  const api = protegerApi({
    ...apiExemplo,
    modo: 'real',
    config: async (_f: string, k: string, padrao: unknown) => guardado[k] ?? padrao,
    salvarConfig: async (_f: string, k: string, v: unknown) => {
      configurou(k, v)
      guardado[k] = v
    },
    desejos: async () => {
      if (op.semLista) throw new Error('sem resposta')
      return lista.map(d => ({ ...d }))
    },
    futuroEntradas: async () => ({ entrada: plano(lista), confirmar: [] }),
    desejoCriar: async (_f: string, d: NovoDesejo) => {
      gravou('criar', d)
      lista = [...lista, desejo('novo1', d.nome, d)]
      return 'novo1'
    },
    desejoMudar: async (_f: string, id: string, m: Mudanca) => {
      gravou(id, m)
      const { apagar, ...campos } = m
      lista = apagar
        ? lista.filter(d => d.id !== id)
        : lista.map(d => (d.id === id ? { ...d, ...arrumarDesejo(campos) } : d))
    },
  } as unknown as Api)
  const papel = op.papel ?? 'casal'
  const resumo = op.limite
    ? { envelopes: [{ id: 'env', dono_id: 'm', limite_mes: op.limite, limite_base: op.limite, livre: op.limite }] }
    : null
  const avisos: string[] = []
  const value = {
    api,
    familia: { id: 'fam-silva', membroId: 'm', membroNome: 'Teste', papel, nome: 'Teste', envelopeId: 'env' },
    resumo,
    versao: 0,
    oculto,
    toast: (t: string) => void avisos.push(t),
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f()
        .then(() => true)
        .catch(() => false),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(Desejos))))
  /** outro aparelho mudou a lista, e o app releu (é o que acontece ao voltar para a janela) */
  const porFora = async (nova: DesejoTela[]) => {
    lista = nova
    await act(async () => invalidarDados(api, 'fam-silva'))
  }
  const texto = () => limpa(box.textContent)
  const ate = (conferir: () => void) =>
    vi.waitFor(
      async () => {
        await act(async () => {})
        conferir()
      },
      { timeout: 8000 },
    )
  const botao = (nome: string) =>
    box.buscar(n => n.tagName === 'BUTTON' && limpa(n.textContent) === nome).at(0) as NoTeste
  const travado = (nome: string) => (props(botao(nome)) as { disabled?: boolean }).disabled === true
  const tocar = async (nome: string) => act(async () => botao(nome).click())
  const escrever = async (no: NoTeste, valor: string) =>
    act(async () => (props(no).onChange as (e: object) => void)({ target: { value: valor } }))
  const campos = () => box.buscar(n => n.tagName === 'INPUT')
  return {
    box,
    texto,
    ate,
    botao,
    travado,
    tocar,
    escrever,
    campos,
    gravou,
    configurou,
    avisos,
    porFora,
    agora: () => lista,
  }
}
const props = (n: NoTeste) =>
  Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as Record<string, unknown>

it('o desejo de R$ 12.000 que só cabe em outubro muda para outubro com um toque, e o Desfazer volta', async () => {
  const antes = [desejo('m1', 'Moto')]
  const a = await abrir(antes)
  await a.ate(() => expect(a.botao('Usar 10/2027 no plano')).toBeTruthy())
  const depois = [desejo('m1', 'Moto', { mes: '2027-10' })]
  const frase = (l: DesejoTela[]) => limpa(fraseDaFalta(faltaEm2029(plano(l))!))
  expect(frase(antes)).not.toBe(frase(depois))
  // o efeito está à vista antes do toque, e nada foi gravado
  expect(a.texto()).toContain(`Em 03/2027: ${frase(antes)}.`)
  expect(a.texto()).toContain(`Em 10/2027: ${frase(depois)}.`)
  expect(a.gravou).not.toHaveBeenCalled()

  await a.tocar('Usar 10/2027 no plano')
  expect(a.gravou).toHaveBeenCalledWith('m1', { mes: '2027-10' })
  await a.ate(() => expect(a.botao('Usar 10/2027 no plano')).toBeFalsy())
  // o Planejamento lê o mesmo plano: a Mesa mostra o mesmo número
  expect(limpa(fraseDaFalta(Math.round(montarMesa(plano(a.agora()), [], []).oficial.falta!)))).toBe(frase(depois))

  await act(async () => expect(await desfazer.executar()).toBe(true))
  expect(a.agora()).toEqual(antes)
}, 20_000)

it('na fila, o botão leva o mês que conta os desejos da frente, e só o dono pode', async () => {
  const a = await abrir([desejo('m1', 'Moto'), desejo('s1', 'Sofá', { meu: false, dono_nome: 'Outra', valor: 9000 })])
  await a.ate(() => expect(a.texto()).toContain('Com os 2 da fila:'))
  expect(a.texto()).toContain('Sem os 2:')
  expect(a.texto()).toContain('Só Outra pode mudar o mês no plano.')
  await a.tocar('Usar 10/2027 no plano')
  expect(a.gravou.mock.calls).toEqual([['m1', { mes: '2027-10' }]])
}, 20_000)

it('Combinado mostra 2029 sem e com o desejo e só grava depois do Confirmar', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })])
  await a.ate(() => expect(a.botao('Combinado')).toBeTruthy())
  await a.tocar('Combinado')
  await a.ate(() => expect(a.texto()).toMatch(/Combinar Moto\?.*Sem ele: \S+ R\$.*Com ele: \S+ R\$/))
  expect(a.gravou).not.toHaveBeenCalled()
  await a.tocar('Voltar')
  expect(a.texto()).not.toContain('Combinar Moto?')
  expect(a.gravou).not.toHaveBeenCalled()
  await a.tocar('Combinado')
  await a.ate(() => expect(a.travado('Confirmar')).toBe(false))
  await a.tocar('Confirmar')
  expect(a.gravou).toHaveBeenCalledWith('m1', { situacao: 'combinado' })
}, 20_000)

it('Feito pergunta se a compra foi anotada; "Ainda não" deixa o desejo na conta', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })])
  await a.ate(() => expect(a.botao('Feito')).toBeTruthy())
  await a.tocar('Feito')
  await a.ate(() => expect(a.texto()).toContain('A compra já foi anotada e o saldo já foi atualizado?'))
  await a.tocar('Ainda não')
  expect(a.gravou).not.toHaveBeenCalled()
  await a.tocar('Feito')
  await a.ate(() => expect(a.travado('Sim, já foi')).toBe(false))
  await a.tocar('Sim, já foi')
  expect(a.gravou).toHaveBeenCalledWith('m1', { situacao: 'feito' })
}, 20_000)

it('tirar da lista o que já saiu da conta não promete melhorar 2029', async () => {
  const a = await abrir([desejo('m1', 'Moto', { situacao: 'desisti' })])
  await a.ate(() => expect(a.botao('Tirar da lista')).toBeTruthy())
  await a.tocar('Tirar da lista')
  await a.ate(() => expect(a.texto()).toContain('Depois: não muda nada.'))
}, 20_000)

it('com o olho fechado, nenhum "ok" vale: a tela pede para abrir o olho', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })], { oculto: true })
  await a.ate(() => expect(a.botao('Desisti')).toBeTruthy())
  await a.tocar('Desisti')
  await a.ate(() => expect(a.texto()).toContain('Abra o olho para ver o efeito em 2029 antes de confirmar.'))
  expect(a.travado('Confirmar')).toBe(true)
  expect(a.texto()).not.toMatch(/R\$ ?\d|faltam|sobram|Moto/)
  expect(a.box.buscar(n => /Usar \d/.test(n.textContent) && n.tagName === 'BUTTON')).toHaveLength(0)
  expect(a.gravou).not.toHaveBeenCalled()
}, 20_000)

it('editar abre o desejo no formulário, mostra 2029 e guarda nome, valor e mês juntos', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })])
  await a.ate(() => expect(a.botao('Editar')).toBeTruthy())
  await a.escrever(a.campos()[0], 'Rascunho')
  await a.tocar('Editar')
  expect(a.texto()).toContain('Editar Moto')
  await a.escrever(a.campos()[0], 'Moto usada')
  await a.escrever(a.campos()[1], '8000')
  expect(a.travado('Guardar mudança')).toBe(true) // a conta ainda não apareceu
  await a.ate(() => expect(a.travado('Guardar mudança')).toBe(false))
  expect(a.texto()).toMatch(/Como está hoje: \S+ R\$.*Com a mudança: \S+ R\$/)
  expect(a.gravou).not.toHaveBeenCalled()
  await a.tocar('Guardar mudança')
  expect(a.agora()[0]).toMatchObject({ nome: 'Moto usada', valor: 8000, mes: '2027-11', situacao: 'pensando' })
  await a.ate(() => expect(a.texto()).toContain('Quero…'))
  expect(props(a.campos()[0]).value).toBe('Rascunho') // o que estava sendo escrito não se perde
}, 20_000)

it('desejo novo só guarda depois que o efeito em 2029 aparece', async () => {
  const a = await abrir([])
  await a.ate(() => expect(a.botao('Guardar na lista')).toBeTruthy())
  await a.escrever(a.campos()[0], 'Bicicleta')
  await a.escrever(a.campos()[1], '1000')
  expect(a.travado('Guardar na lista')).toBe(true)
  await a.ate(() => expect(a.travado('Guardar na lista')).toBe(false))
  expect(a.texto()).toMatch(/Sem ele: \S+ R\$.*Com ele: \S+ R\$/)
  await a.tocar('Guardar na lista')
  expect(a.agora().map(d => d.nome)).toEqual(['Bicicleta'])
}, 20_000)

it('a pessoa da família edita o próprio desejo e não vê 2029', async () => {
  const a = await abrir([desejo('m1', 'Bicicleta', { valor: 500 })], { papel: 'pessoa' })
  await a.ate(() => expect(a.botao('Editar')).toBeTruthy())
  await a.tocar('Feito')
  expect(a.texto()).toContain('A compra já foi anotada?')
  await a.tocar('Ainda não')
  await a.tocar('Editar')
  await a.escrever(a.campos()[1], '600')
  await a.tocar('Guardar mudança')
  expect(a.agora()[0].valor).toBe(600)
  expect(a.texto()).not.toMatch(/2029|no plano/)
}, 20_000)

it('desejo marcado para 2029 diz que está depois do plano, e não que cabe até 12/2028', async () => {
  const a = await abrir([desejo('m1', 'Reforma', { mes: '2029-03', valor: 3000 })])
  await a.ate(() => expect(a.texto()).toContain('Marcado para 03/2029, depois de 12/2028.'))
  expect(a.texto()).not.toContain('Cabe no plano até 12/2028.')
}, 20_000)

it('avisa quando a mesma viagem está nos desejos e nas viagens planejadas', async () => {
  const viagens = [
    {
      id: 'v1',
      nome: 'Gramado',
      mes: '2027-11',
      compra: '2027-02',
      pacote: 6000,
      parcelas: 10,
      custos_la: 2000,
      desconto_vista: null,
      situacao: 'planejando',
    },
  ]
  const a = await abrir([desejo('m1', 'Viagem para Gramado', { mes: '2027-11' })], { config: { viagens } })
  await a.ate(() => expect(a.texto()).toContain('Pode estar contando 2 vezes.'))
  expect(a.gravou).not.toHaveBeenCalled()
}, 20_000)

it('com a Caixa ligada, "sem ele" é o número do Planejamento, e a tela diz de onde vem', async () => {
  const projecao = lerProjecaoCrua({
    gerado_em: '2026-12-09T11:00:00Z',
    taxa_mes: 0.01,
    meses: Array.from({ length: 27 }, (_, ordem) => ({
      ordem,
      previsto_entra: 3000,
      previsto_sai: 2400,
      previsto_fica: 2000 * (ordem + 1) + 321,
    })),
  })
  falso.ligada = true
  falso.ler.mockResolvedValue(projecao)
  const lista = [desejo('m1', 'Moto', { mes: '2027-11' })]
  const oficial = entradaDoCenario(ligarCaixa({ entrada: plano(lista), confirmar: [] }, projecao).ent, 'garantido')!
  const doPlanejamento = limpa(fraseDaFalta(faltaEm2029(oficial)!))
  expect(doPlanejamento).not.toBe(limpa(fraseDaFalta(faltaEm2029(plano([]))!)))
  const a = await abrir(lista)
  await a.ate(() => expect(a.texto()).toContain('Previsão da Caixa da Família, de 09/12'))
  expect(a.texto()).toContain('O quadro "Em 2029" soma os desejos à previsão da Caixa.')
  await a.tocar('Desisti')
  await a.ate(() => expect(a.texto()).toContain(`Sem ele: ${doPlanejamento}.`))
  expect(a.texto()).toMatch(/Com ele: \S+ R\$/)
}, 20_000)

it('desejo do salário que tira outro de dentro do limite mostra que 2029 muda', async () => {
  const a = await abrir([desejo('g', 'Tablet', { valor: 900, mes: '2027-01' })], {
    limite: 1000,
    config: { desejos_quem_paga: { g: 'salario' } },
  })
  await a.ate(() => expect(a.texto()).toContain('Cabe no limite de R$ 1.000 do mês.'))
  await a.tocar('Desisti')
  await a.ate(() => expect(a.texto()).toContain('Cabe no limite do salário: não muda 2029.'))
  await a.tocar('Voltar')
  await a.escrever(a.campos()[0], 'Fone')
  await a.escrever(a.campos()[1], '200')
  await act(async () =>
    (a.box.buscar(n => n.tagName === 'BUTTON' && limpa(n.textContent) === 'Do meu salário').at(0) as NoTeste).click(),
  )
  await a.ate(() => expect(a.travado('Guardar na lista')).toBe(false))
  expect(a.texto()).toMatch(/Sem ele: \S+ R\$.*Com ele: \S+ R\$/)
}, 20_000)

it('editar respeita o que mudou em outro aparelho e manda só o que a pessoa mexeu', async () => {
  const moto = desejo('m1', 'Moto', { mes: '2027-11' })
  const a = await abrir([moto])
  await a.ate(() => expect(a.botao('Editar')).toBeTruthy())
  await a.tocar('Editar')
  await a.escrever(a.campos()[0], 'Moto usada')
  await a.porFora([{ ...moto, mes: '2027-12' }])
  const mes = () => props(a.box.buscar(n => n.tagName === 'SELECT')[0]).value
  await a.ate(() => expect(mes()).toBe('2027-12'))
  expect(props(a.campos()[0]).value).toBe('Moto usada')
  await a.ate(() => expect(a.travado('Guardar mudança')).toBe(false))
  await a.tocar('Guardar mudança')
  expect(a.gravou.mock.calls).toEqual([['m1', { nome: 'Moto usada' }]])
}, 20_000)

it('o desejo aberto para editar saiu da lista em outro aparelho: fecha e avisa', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })])
  await a.ate(() => expect(a.botao('Editar')).toBeTruthy())
  await a.tocar('Editar')
  await a.porFora([])
  await a.ate(() => expect(a.texto()).toContain('Quero…'))
  expect(a.avisos).toEqual(['Moto mudou em outro lugar e não está mais aberto para editar.'])
  expect(a.gravou).not.toHaveBeenCalled()
}, 20_000)

it('caixa já apertado sem o desejo: a fila não oferece mudar o mês', async () => {
  const caro = [desejo('m1', 'Moto', { mes: '2026-11' }), desejo('s1', 'Sofá', { mes: '2026-11' })]
  const divida = [desejo('x', 'Obra', { valor: 900_000, mes: '2026-12' })]
  const a = await abrir([...divida, ...caro], { config: { desejos_quem_paga: { x: 'salario' } } })
  await a.ate(() => expect(a.texto()).toContain('O caixa já está apertado, mesmo sem ele.'))
  expect(a.box.buscar(n => n.tagName === 'BUTTON' && /^Usar \d/.test(limpa(n.textContent)))).toHaveLength(0)
}, 20_000)

it('combinar o desejo que está aberto para editar não apaga o que a pessoa escreveu', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })])
  await a.ate(() => expect(a.botao('Editar')).toBeTruthy())
  await a.tocar('Editar')
  await a.escrever(a.campos()[0], 'Moto usada')
  await a.tocar('Combinado')
  await a.ate(() => expect(a.travado('Confirmar')).toBe(false))
  await a.tocar('Confirmar')
  await a.ate(() => expect(a.agora()[0].situacao).toBe('combinado'))
  expect(props(a.campos()[0]).value).toBe('Moto usada')
  expect(a.texto()).toContain('Editar Moto')
}, 20_000)

it('sem conseguir ler a lista, a tela diz que falta a conta de 2029 e deixa guardar', async () => {
  const a = await abrir([], { semLista: true })
  await a.escrever(a.campos()[0], 'Bicicleta')
  await a.escrever(a.campos()[1], '12000')
  await a.ate(() => expect(a.texto()).toContain('A conta de 2029 precisa da lista.'))
  await a.ate(() => expect(a.travado('Guardar na lista')).toBe(false))
}, 20_000)

const quem = (a: Awaited<ReturnType<typeof abrir>>, nome: string) =>
  act(async () =>
    a.box
      .buscar(n => n.getAttribute('aria-label') === 'Quem paga: Moto')[0]
      .buscar(n => n.tagName === 'BUTTON' && limpa(n.textContent) === nome)[0]
      .click(),
  )

it('trocar quem paga mostra 2029 antes, e só grava depois do ok', async () => {
  const moto = desejo('m1', 'Moto', { valor: 900, mes: '2027-11' })
  const a = await abrir([moto], { limite: 1000 })
  await a.ate(() => expect(a.texto()).toContain('Da família'))
  await quem(a, 'Do meu salário')
  const com = limpa(fraseDaFalta(faltaEm2029(plano([moto]))!))
  const sem = limpa(fraseDaFalta(faltaEm2029(plano([]))!))
  expect(com).not.toBe(sem)
  await a.ate(() => expect(a.texto()).toContain(`Em 2029Da família: ${com}.Do meu salário: ${sem}.`))
  expect(a.texto()).toContain('Pagar Moto com o seu salário?')
  expect(a.texto()).toContain('Sai da fila do casal. Cabe no limite de R$ 1.000 do mês.')
  expect(a.configurou).not.toHaveBeenCalled()
  await a.tocar('Voltar')
  expect(a.configurou).not.toHaveBeenCalled()
  await quem(a, 'Do meu salário')
  await a.ate(() => expect(a.travado('Confirmar')).toBe(false))
  await a.tocar('Confirmar')
  await a.ate(() => expect(a.configurou).toHaveBeenCalledWith('desejos_quem_paga', { m1: 'salario' }))
  expect(a.avisos).toEqual(['Moto saiu da fila do casal.'])
  // a volta: agora o "antes" é o salário
  await quem(a, 'Da família')
  await a.ate(() => expect(a.texto()).toContain(`Em 2029Do meu salário: ${sem}.Da família: ${com}.`))
  expect(a.texto()).toContain('Entra na fila do casal e na conta de 2029.')
}, 20_000)

it('passar para o salário um desejo acima do limite diz que 2029 não muda e por quê', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })], { limite: 1000 })
  await a.ate(() => expect(a.texto()).toContain('Da família'))
  await quem(a, 'Do meu salário')
  await a.ate(() => expect(a.texto()).toContain('Do meu salário: não muda nada.'))
  expect(a.texto()).toContain('Passa do limite de R$ 1.000 do mês. Por isso, continua na conta de 2029.')
}, 20_000)

it('com o olho fechado, trocar quem paga pede para abrir o olho', async () => {
  const a = await abrir([desejo('m1', 'Moto', { mes: '2027-11' })], { limite: 1000, oculto: true })
  // com o olho fechado o nome do grupo também some: acha o botão dentro do próprio desejo da lista
  const doSalario = () =>
    a.box
      .buscar(n => n.getAttribute('data-entidade') === 'm1')
      .flatMap(li => li.buscar(n => n.tagName === 'BUTTON' && limpa(n.textContent) === 'Do meu salário'))[0]
  await a.ate(() => expect(doSalario()).toBeTruthy())
  await act(async () => doSalario().click())
  expect(a.texto()).toContain('Abra o olho para ver o efeito em 2029 antes de confirmar.')
  expect(a.travado('Confirmar')).toBe(true)
  expect(a.configurou).not.toHaveBeenCalled()
}, 20_000)
