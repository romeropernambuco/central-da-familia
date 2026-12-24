// Casa: serviços, gás e folha por papel, só com dados inventados e API simulada em memória.
// Teste puro de tela: nada aqui fala com servidor. fetch e WebSocket ficam bloqueados; se algo tentar rede, o teste falha.
// Não prova RLS nem autorização do servidor: só o que a tela pede e mostra.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DocumentoTeste, NoTeste } from '../escritorio/numeros.dom-teste'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { apiExemplo } from '../../api/exemplo'
import type { Api } from '../../api/tipos'
import { esconderValores } from '../../lib/olho'
import { rascunhos } from '../../app/rascunhos'
import { Casa } from './Casa'

const roots: Root[] = []
const redeTentada: string[] = []
beforeEach(() => {
  redeTentada.length = 0
  vi.stubGlobal('fetch', (u: unknown) => {
    redeTentada.push(String(u))
    return Promise.reject(new Error('rede bloqueada no teste'))
  })
  vi.stubGlobal(
    'WebSocket',
    class {
      constructor(u: string) {
        redeTentada.push(u)
        throw new Error('rede bloqueada no teste')
      }
    },
  )
})
afterEach(async () => {
  for (const r of roots.splice(0)) await act(async () => r.unmount())
  expect(redeTentada, 'nenhuma chamada de rede').toEqual([])
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as any

/** Pessoa inventada: nada aqui é dado da família. */
const FOLHA = { pessoas: [{ id: 'z1', nome: 'Zuleica Inventada', funcao: 'Cozinha', salario: 1800 }], daePaga: {} }
const PRESTADORES = [{ id: 'p1', nome: 'Teobaldo Ficticio', servico: 'Jardineiro', dia: 3, valor: 150 }]

async function montar(
  papel: 'casal' | 'pessoa' | 'equipe',
  secao: string,
  cfg: Record<string, unknown>,
  api: Partial<Api> = {},
) {
  const doc = new DocumentoTeste()
  Object.assign(NoTeste.prototype, {
    focus() {},
    closest() {
      return null
    },
    querySelectorAll() {
      return []
    },
  })
  Object.assign(doc.documentElement, { dataset: {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { document: doc, HTMLElement: NoTeste, HTMLIFrameElement: class {} }),
  )
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('location', {
    hash: `#/casa?secao=${secao}`,
    search: '?sem3d',
    origin: 'https://teste.invalid',
    pathname: '/',
  })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const pedidas: string[] = []
  const salvas: [string, unknown][] = []
  const abrirLancar = vi.fn()
  const ctx = {
    api: {
      ...apiExemplo,
      membros: async () => [],
      lancamentos: async () => [],
      avisosCasa: async () => [],
      config: async (_f: string, k: string, p: unknown) => {
        pedidas.push(k)
        return k in cfg ? JSON.parse(JSON.stringify(cfg[k])) : p
      },
      salvarConfig: async (_f: string, k: string, v: unknown) => {
        salvas.push([k, JSON.parse(JSON.stringify(v))])
        cfg[k] = v
      },
      escritorioHoje: async () => ({ funcionarios: [], entregue: [], trabalhando: [], precisa_de_voce: [] }),
      ...api,
    },
    familia: {
      id: 'fam-teste',
      papel,
      nome: 'Família Inventada',
      membroId: 'm1',
      membroNome: 'Quitéria',
      envelopeId: null,
    },
    resumo: null,
    sessao: null,
    versao: 0,
    oculto: false,
    toast() {},
    abrirLancar,
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) => {
      try {
        await f()
        return true
      } catch {
        return false
      }
    },
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, createElement(Casa))))
  await act(async () => {})
  const botao = (t: string) => box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === t)[0]
  const clicar = async (t: string) => {
    const b = botao(t)
    expect(b, t).toBeDefined()
    await act(async () => b.click())
    await act(async () => {})
  }
  const abas = () =>
    box.buscar(n => n.tagName === 'DIV' && n.getAttribute('aria-label') === 'Parte da casa')[0]?.textContent || ''
  return { box, pedidas, salvas, abrirLancar, clicar, botao, abas }
}

const dia = (iso: string) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso + 'T12:00:00-03:00'))
}

it('casal: Folha mostra quanto guardar (13º 150 + férias 200 = 350) e o aviso da guia do dia 1 ao 7', async () => {
  dia('2026-12-03')
  esconderValores(false)
  const a = await montar('casal', 'folha', { casa_folha: FOLHA })
  expect(a.abas()).toContain('Folha')
  const t = a.box.textContent.replace(/\s/g, ' ')
  expect(t).toContain('salário R$ 1.800')
  expect(t).toMatch(/guardar\s*R\$\s*350/)
  expect(t).toContain('A guia mensal do governo vence 07/12')
  expect(t).toContain('Faltam 4 dias.')
  await a.clicar('Já paguei a guia deste mês')
  expect(a.salvas.at(-1)).toEqual(['casa_folha', { ...FOLHA, daePaga: { '2026-12': true } }])
  expect(a.box.textContent).toContain('Guia mensal do governo marcada como paga.')
})

it('casal: depois do dia 7 a guia não cobra; cadastrar pessoa grava salário na casa_folha', async () => {
  dia('2026-12-08')
  esconderValores(false)
  const a = await montar('casal', 'folha', { casa_folha: { pessoas: [], daePaga: {} } })
  expect(a.box.textContent).not.toContain('vence 07/12')
  await a.clicar('Cadastrar pessoa')
  const form = a.box.buscar(n => n.tagName === 'FORM')[0]
  // acha o campo pelo rótulo que o envolve (a mesma associação que o navegador usa), não pela ordem
  const campoDoRotulo = (texto: string) => {
    const rotulo = form.buscar(
      n => n.tagName === 'LABEL' && n.buscar(s => s.tagName === 'SPAN')[0]?.textContent === texto,
    )
    expect(rotulo, `um rótulo "${texto}"`).toHaveLength(1)
    const campos = rotulo[0].buscar(n => n.tagName === 'INPUT')
    expect(campos, `um campo dentro de "${texto}"`).toHaveLength(1)
    return campos[0]
  }
  const nome = campoDoRotulo('Nome')
  const salario = campoDoRotulo('Salário na carteira')
  await act(async () => props(nome).onChange({ target: { value: 'Benedita Inventada' } }))
  await act(async () => props(salario).onChange({ target: { value: '2100' } }))
  await act(async () => props(form).onSubmit({ preventDefault() {} }))
  await act(async () => {})
  const gravada = a.salvas.find(([k]) => k === 'casa_folha')?.[1] as typeof FOLHA | undefined
  expect(gravada?.pessoas[0]).toMatchObject({ nome: 'Benedita Inventada', funcao: 'Assessor da Casa', salario: 2100 })
})

it('casal: Gás calcula a média, avisa 5 dias antes e "Troquei hoje" grava a data uma vez só', async () => {
  dia('2026-12-08')
  const a = await montar('casal', 'gas', { casa_gas: { trocas: ['2026-11-01', '2026-11-21'] } })
  const t = a.box.textContent.replace(/\s/g, ' ')
  expect(t).toMatch(/dura em média\s*20\s*dias/)
  expect(t).toContain('Deve acabar perto de 11/12')
  expect(t).toContain('O app avisa em 06/12')
  expect(t).toContain('Hora de pedir o gás')
  await a.clicar('Troquei hoje')
  expect(a.salvas).toEqual([['casa_gas', { trocas: ['2026-11-01', '2026-11-21', '2026-12-08'] }]])
  expect(a.botao('Troquei hoje')?.getAttribute('disabled')).not.toBeNull()
})

it('casal: Serviços mostra valor por visita e "Veio hoje" grava a data e abre o lançamento com o valor', async () => {
  dia('2026-12-09') // quarta = dia 3
  esconderValores(false)
  const a = await montar('casal', 'prestadores', { casa_prestadores: PRESTADORES })
  const t = a.box.textContent.replace(/\s/g, ' ')
  expect(t).toContain('Jardineiro')
  expect(t).toMatch(/R\$\s*150/)
  expect(t).toContain('É hoje.')
  await a.clicar('Veio hoje')
  expect(a.salvas).toEqual([['casa_prestadores', [{ ...PRESTADORES[0], ultimaVez: '2026-12-09' }]]])
  expect(a.abrirLancar).toHaveBeenCalledWith(
    expect.objectContaining({ valor: 150, descricao: 'Jardineiro Teobaldo Ficticio' }),
  )
})

it('pessoa da família: só Lista e Gás; pedir Folha ou Serviços pelo endereço cai na Lista e nenhum salário aparece', async () => {
  dia('2026-12-03')
  esconderValores(false)
  for (const secao of ['folha', 'prestadores']) {
    // servidor permissivo de propósito: mesmo se a folha chegasse, a tela da pessoa não pode mostrar salário
    const a = await montar('pessoa', secao, { casa_folha: FOLHA, casa_prestadores: PRESTADORES })
    expect(a.abas()).toBe('ListaGás')
    const t = a.box.textContent
    expect(t).toContain('Lista de compras')
    expect(t).not.toMatch(/R\$|1\.800|salário|Zuleica|Teobaldo|guia mensal/i)
    // registro do que a tela pede ao banco (o RLS do servidor não está coberto aqui)
    console.info(`[pessoa secao=${secao}] chaves pedidas:`, [...new Set(a.pedidas)].sort().join(', '))
  }
})

it('Assessor da Casa (equipe): tela própria, sem valor, sem pedir a casa_folha, mesmo com o endereço da Folha', async () => {
  dia('2026-12-03')
  esconderValores(false)
  const casaDaEquipe = vi.fn().mockResolvedValue({
    hoje: '2026-12-03',
    lista: [{ id: 'i1', nome: 'Arroz inventado', ok: false }],
    comprado: [],
    prestadores: [{ id: 'p1', nome: 'Teobaldo Ficticio', servico: 'Jardineiro', dia: 3, proxima_visita: '2026-12-09' }],
    gas: { trocas: ['2026-11-01', '2026-11-21'], media_dias: 20, proxima_troca: '2026-12-11' },
    presenca: { hoje: [], meu_ponto: {} },
  })
  const a = await montar('equipe', 'folha', { casa_folha: FOLHA, casa_prestadores: PRESTADORES }, { casaDaEquipe })
  const t = a.box.textContent
  expect(a.abas()).toBe('')
  expect(t).toContain('O gás acabou')
  expect(t).toContain('Quem vem para casa')
  expect(t).not.toMatch(/R\$|1\.800|salário|Folha|guia mensal|Zuleica/i)
  expect(a.pedidas).not.toContain('casa_folha')
  expect(a.pedidas).not.toContain('casa_prestadores')
  console.info('[equipe secao=folha] chaves pedidas:', [...new Set(a.pedidas)].sort().join(', ') || '(nenhuma)')
})

it('Assessor da Casa: "O gás acabou" pede confirmação e só envia depois de 6 segundos', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-03T12:00:00-03:00'))
  const casa = {
    hoje: '2026-12-03',
    lista: [],
    comprado: [],
    prestadores: [],
    gas: { trocas: [] },
    presenca: { hoje: [], meu_ponto: {} },
  }
  const casaMarcar = vi.fn().mockResolvedValue(casa)
  const a = await montar('equipe', '', {}, { casaDaEquipe: vi.fn().mockResolvedValue(casa), casaMarcar })
  await a.clicar('O gás acabou')
  expect(casaMarcar).not.toHaveBeenCalled()
  await a.clicar('Confirmar que acabou')
  expect(a.box.textContent).toContain('Vai enviar em 6 segundos.')
  await act(async () => vi.advanceTimersByTime(5900))
  expect(casaMarcar).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTime(200))
  expect(casaMarcar).toHaveBeenCalledWith('fam-teste', 'acabou', { nome: 'Gás de cozinha' })
})

/** Campo pelo rótulo que o envolve, dentro do formulário aberto. */
function campoNoForm(form: NoTeste, texto: string) {
  const rotulo = form.buscar(
    n => n.tagName === 'LABEL' && n.buscar(s => s.tagName === 'SPAN')[0]?.textContent === texto,
  )
  expect(rotulo, `um rótulo "${texto}"`).toHaveLength(1)
  const campos = rotulo[0].buscar(n => n.tagName === 'INPUT')
  expect(campos, `um campo dentro de "${texto}"`).toHaveLength(1)
  return campos[0]
}
/** Registra qual campo recebeu o foco (o documento de teste não tem foco de verdade). */
function vigiarFoco() {
  const foco: { no: NoTeste | null } = { no: null }
  Object.assign(NoTeste.prototype, {
    focus(this: NoTeste) {
      foco.no = this
    },
  })
  return foco
}
const aviso = (form: NoTeste) => form.buscar(n => n.getAttribute('role') === 'alert')

it('casal: Novo serviço avisa campo vazio ou só com espaços, sem gravar; preenchido grava como digitado, repetido aceito', async () => {
  rascunhos.clear()
  esconderValores(false)
  const a = await montar('casal', 'prestadores', { casa_prestadores: [...PRESTADORES] })
  const foco = vigiarFoco()
  await a.clicar('Novo serviço')
  const form = a.box.buscar(n => n.tagName === 'FORM' && n.textContent.includes('Nome da pessoa'))[0]
  const serv = campoNoForm(form, 'Serviço')
  const nome = campoNoForm(form, 'Nome da pessoa')
  const enviar = async () => {
    await act(async () => props(form).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  expect(serv.getAttribute('aria-required')).toBe('true')
  expect(nome.getAttribute('aria-required')).toBe('true')

  // vazio
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o serviço, por exemplo Jardineiro.'])
  expect(aviso(form)[0].getAttribute('id')).toBe('aviso-novo-servico')
  expect(serv.getAttribute('aria-invalid')).toBe('true')
  expect(serv.getAttribute('aria-describedby')).toBe('aviso-novo-servico')
  expect(foco.no).toBe(serv)

  // só espaços no serviço, depois só espaços no nome
  await act(async () => props(serv).onChange({ target: { value: '   ' } }))
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o serviço, por exemplo Jardineiro.'])
  await act(async () => props(serv).onChange({ target: { value: ' Piscineiro ' } }))
  await act(async () => props(nome).onChange({ target: { value: '   ' } }))
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o nome da pessoa.'])
  expect(nome.getAttribute('aria-invalid')).toBe('true')
  expect(nome.getAttribute('aria-describedby')).toBe('aviso-novo-servico')
  expect(serv.getAttribute('aria-invalid')).toBe('false')
  expect(serv.getAttribute('aria-describedby')).toBeNull()
  expect(foco.no).toBe(nome)
  expect(a.salvas.filter(([k]) => k === 'casa_prestadores')).toEqual([])

  // preenchido: mesmo nome de quem já existe e serviço com espaços em volta, gravados como digitados
  await act(async () => props(nome).onChange({ target: { value: 'Teobaldo Ficticio' } }))
  await enviar()
  const gravada = a.salvas.filter(([k]) => k === 'casa_prestadores').at(-1)?.[1] as typeof PRESTADORES | undefined
  expect(gravada).toHaveLength(2)
  expect(gravada?.[1]).toMatchObject({ nome: 'Teobaldo Ficticio', servico: ' Piscineiro ' })
  expect(a.box.buscar(n => n.getAttribute('role') === 'alert' && n.textContent.startsWith('Informe'))).toEqual([])
})

it('casal: Nova pessoa da Folha avisa nome vazio ou só com espaços e salário vazio, sem gravar; preenchido grava, repetido aceito', async () => {
  rascunhos.clear()
  dia('2026-12-08')
  esconderValores(false)
  const a = await montar('casal', 'folha', { casa_folha: JSON.parse(JSON.stringify(FOLHA)) })
  const foco = vigiarFoco()
  const doc = document as unknown as NoTeste & { getElementById?: (id: string) => NoTeste | undefined }
  doc.getElementById = id => a.box.buscar(n => n.getAttribute('id') === id)[0]
  await a.clicar('Cadastrar pessoa')
  const form = a.box.buscar(n => n.tagName === 'FORM' && n.textContent.includes('Salário na carteira'))[0]
  const nome = campoNoForm(form, 'Nome')
  const salario = campoNoForm(form, 'Salário na carteira')
  const enviar = async () => {
    await act(async () => props(form).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  expect(nome.getAttribute('aria-required')).toBe('true')

  // vazio
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o nome da pessoa.'])
  expect(aviso(form)[0].getAttribute('id')).toBe('aviso-nova-pessoa')
  expect(nome.getAttribute('aria-invalid')).toBe('true')
  expect(nome.getAttribute('aria-describedby')).toBe('aviso-nova-pessoa')
  expect(foco.no).toBe(nome)

  // só espaços
  await act(async () => props(nome).onChange({ target: { value: '    ' } }))
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o nome da pessoa.'])

  // nome igual ao de quem já existe, salário vazio
  await act(async () => props(nome).onChange({ target: { value: 'Zuleica Inventada' } }))
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o salário na carteira.'])
  expect(nome.getAttribute('aria-invalid')).toBe('false')
  expect(salario.getAttribute('id')).toBe('sal-nova-pessoa')
  expect(foco.no).toBe(salario)
  expect(a.salvas.filter(([k]) => k === 'casa_folha')).toEqual([])

  // preenchido
  await act(async () => props(salario).onChange({ target: { value: '1900' } }))
  await enviar()
  const gravada = a.salvas.filter(([k]) => k === 'casa_folha').at(-1)?.[1] as typeof FOLHA | undefined
  expect(gravada?.pessoas).toHaveLength(2)
  expect(gravada?.pessoas[1]).toMatchObject({ nome: 'Zuleica Inventada', funcao: 'Assessor da Casa', salario: 1900 })
})

it('casal: Novo serviço — corrigir apaga o aviso na hora; espaços não apagam; reenviar grava', async () => {
  rascunhos.clear()
  esconderValores(false)
  const a = await montar('casal', 'prestadores', { casa_prestadores: [...PRESTADORES] })
  await a.clicar('Novo serviço')
  const form = a.box.buscar(n => n.tagName === 'FORM' && n.textContent.includes('Nome da pessoa'))[0]
  const serv = campoNoForm(form, 'Serviço')
  const nome = campoNoForm(form, 'Nome da pessoa')
  expect([props(serv).value, props(nome).value], 'abre sem rascunho de outro caso').toEqual(['', ''])
  const enviar = async () => {
    await act(async () => props(form).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  await enviar()
  await act(async () => props(serv).onChange({ target: { value: '  ' } }))
  expect(aviso(form), 'só espaços não apaga o aviso').toHaveLength(1)
  expect(serv.getAttribute('aria-invalid')).toBe('true')
  await act(async () => props(serv).onChange({ target: { value: 'Piscineiro' } }))
  expect(aviso(form), 'corrigir apaga sem reenviar').toEqual([])
  expect(serv.getAttribute('aria-invalid')).toBe('false')
  expect(serv.getAttribute('aria-describedby')).toBeNull()
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o nome da pessoa.'])
  await act(async () => props(serv).onChange({ target: { value: 'Piscineiro e jardim' } }))
  expect(aviso(form), 'mexer em outro campo não apaga o aviso do nome').toHaveLength(1)
  await act(async () => props(nome).onChange({ target: { value: 'Clotilde Inventada' } }))
  expect(aviso(form)).toEqual([])
  await enviar()
  const gravada = a.salvas.filter(([k]) => k === 'casa_prestadores').at(-1)?.[1] as typeof PRESTADORES | undefined
  expect(gravada?.[1]).toMatchObject({ nome: 'Clotilde Inventada', servico: 'Piscineiro e jardim' })
})

it('casal: Nova pessoa — corrigir nome e salário apaga o aviso na hora; reenviar grava', async () => {
  rascunhos.clear()
  dia('2026-12-08')
  esconderValores(false)
  const a = await montar('casal', 'folha', { casa_folha: JSON.parse(JSON.stringify(FOLHA)) })
  const doc = document as unknown as NoTeste & { getElementById?: (id: string) => NoTeste | undefined }
  doc.getElementById = id => a.box.buscar(n => n.getAttribute('id') === id)[0]
  await a.clicar('Cadastrar pessoa')
  const form = a.box.buscar(n => n.tagName === 'FORM' && n.textContent.includes('Salário na carteira'))[0]
  const nome = campoNoForm(form, 'Nome')
  const salario = campoNoForm(form, 'Salário na carteira')
  expect(props(nome).value, 'abre sem rascunho de outro caso').toBe('')
  const enviar = async () => {
    await act(async () => props(form).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  await enviar()
  await act(async () => props(nome).onChange({ target: { value: 'Genoveva Inventada' } }))
  expect(aviso(form)).toEqual([])
  expect(nome.getAttribute('aria-invalid')).toBe('false')
  await enviar()
  expect(aviso(form).map(n => n.textContent)).toEqual(['Informe o salário na carteira.'])
  await act(async () => props(salario).onChange({ target: { value: '2.000' } }))
  expect(aviso(form), 'salário preenchido apaga o aviso').toEqual([])
  await enviar()
  const gravada = a.salvas.filter(([k]) => k === 'casa_folha').at(-1)?.[1] as typeof FOLHA | undefined
  expect(gravada?.pessoas.at(-1)).toMatchObject({ nome: 'Genoveva Inventada', salario: 2000 })
})
