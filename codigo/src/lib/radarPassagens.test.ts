// As regras do radar de passagens (dono, 24/12/2026), com rotas e preços inventados, em centavos.
import { describe, expect, it } from 'vitest'
import {
  abaixoDoTipico,
  compararCaminhos,
  contraOTeto,
  contraOVizinho,
  diasSemDado,
  faltaParaAMeta,
  lerResumoDoRadar,
  linhasDoRadar,
  mensagemParaOAgente,
  metaInternacional,
  metaNacional,
  porPessoaETotal,
  radarParado,
  resumoDoArquivo,
  rodadaDaEquipe,
  rotuloDoRadar,
  situacaoDoPreco,
  type PrecoDoRadar,
} from './radarPassagens'

const preco = (x: Partial<PrecoDoRadar>): PrecoDoRadar => ({
  porPessoa: 800_00,
  meta: 1_000_00,
  tipico: 1_250_00,
  segundaFonte: null,
  ...x,
})

describe('por pessoa e total', () => {
  it('divide o total do grupo e multiplica o preço por pessoa', () => {
    expect(porPessoaETotal(6_000_00, 'grupo', 6)).toEqual({ porPessoa: 1_000_00, total: 6_000_00 })
    expect(porPessoaETotal(1_000_00, 'pessoa', 7)).toEqual({ porPessoa: 1_000_00, total: 7_000_00 })
  })
  it('sem saber quem viaja, não calcula', () => {
    expect(porPessoaETotal(6_000_00, 'grupo', null)).toBeNull()
    expect(porPessoaETotal(6_000_00, 'grupo', 0)).toBeNull()
    expect(porPessoaETotal(-1, 'pessoa', 6)).toBeNull()
  })
})

describe('a meta', () => {
  it('nacional é o p25 do trecho, ida e volta', () => {
    expect(metaNacional(450_00)).toBe(900_00)
  })
  it('internacional é 20% abaixo do típico', () => {
    expect(metaInternacional(5_000_00)).toBe(4_000_00)
  })
})

describe('a situação do preço', () => {
  it('abaixo da meta nas duas fontes é achado', () => {
    expect(situacaoDoPreco(preco({ segundaFonte: 950_00 }))).toBe('achado')
  })
  it('abaixo da meta numa fonte só é falta conferir, nunca achado', () => {
    expect(situacaoDoPreco(preco({ segundaFonte: null }))).toBe('falta conferir')
    expect(situacaoDoPreco(preco({ segundaFonte: 1_100_00 }))).toBe('falta conferir')
  })
  it('até 15% acima da meta é quase lá', () => {
    expect(situacaoDoPreco(preco({ porPessoa: 1_150_00 }))).toBe('quase la')
    expect(situacaoDoPreco(preco({ porPessoa: 1_151_00 }))).toBe('preco bom')
  })
  it('entre a meta e o típico é preço bom, e o típico ainda conta', () => {
    expect(situacaoDoPreco(preco({ porPessoa: 1_250_00 }))).toBe('preco bom')
  })
  it('acima do típico nunca é bom, mesmo perto da meta', () => {
    expect(situacaoDoPreco(preco({ porPessoa: 1_251_00 }))).toBe('acima')
    expect(situacaoDoPreco(preco({ porPessoa: 1_100_00, tipico: 1_050_00 }))).toBe('acima')
  })
  it('sem preço típico, só a meta decide', () => {
    expect(situacaoDoPreco(preco({ porPessoa: 1_100_00, tipico: null }))).toBe('quase la')
    expect(situacaoDoPreco(preco({ porPessoa: 1_400_00, tipico: null }))).toBe('acima')
  })
  it('diz quanto está abaixo do típico', () => {
    expect(abaixoDoTipico(1_000_00, 1_250_00)).toBe(20)
    expect(abaixoDoTipico(1_300_00, 1_250_00)).toBeNull()
    expect(abaixoDoTipico(1_000_00, null)).toBeNull()
  })
})

describe('o vizinho por terra', () => {
  const vizinho = { nome: 'Capital vizinha', porPessoa: 2_000_00, terraPorPessoa: 150_00 }
  it('destino mais caro que o vizinho com o ônibus perde', () => {
    expect(contraOVizinho(2_600_00, vizinho)).toEqual({ perde: true, peloVizinho: 2_150_00, diferenca: 450_00 })
  })
  it('destino mais barato que o vizinho com o ônibus vale', () => {
    expect(contraOVizinho(2_100_00, vizinho).perde).toBe(false)
  })
  it('empate perde: não compensa pagar o mesmo sem a folga do vizinho', () => {
    expect(contraOVizinho(2_150_00, vizinho).perde).toBe(true)
  })
})

describe('porta de entrada e saída por outra cidade', () => {
  it('bilhete único ganha quando as partes somadas passam dele', () => {
    const c = compararCaminhos([
      { nome: 'Bilhete único', partes: [4_800_00] },
      { nome: 'Direto até a porta e trecho barato', partes: [4_000_00, 1_050_00] },
    ])
    expect(c.map(x => x.nome)).toEqual(['Bilhete único', 'Direto até a porta e trecho barato'])
    expect(c[1].aMais).toBe(250_00)
  })
  it('sair por outra capital ganha quando o voo com a ponte fica abaixo do direto', () => {
    const c = compararCaminhos([
      { nome: 'Direto da nossa cidade', partes: [5_500_00] },
      { nome: 'Por outra capital', partes: [3_700_00, 850_00] },
    ])
    expect(c[0]).toEqual({ nome: 'Por outra capital', porPessoa: 4_550_00, aMais: 0 })
    expect(c[1].aMais).toBe(950_00)
  })
  it('multitrecho caro vai para o fim, e caminho sem preço fica de fora', () => {
    const c = compararCaminhos([
      { nome: 'Multitrecho', partes: [6_700_00] },
      { nome: 'Bilhete único', partes: [4_800_00] },
      { nome: 'Sem preço', partes: [] },
      { nome: 'Preço quebrado', partes: [1_000_00, Number.NaN] },
    ])
    expect(c.map(x => x.nome)).toEqual(['Bilhete único', 'Multitrecho'])
  })
  it('no empate vale a ordem dada', () => {
    const c = compararCaminhos([
      { nome: 'Bilhete único', partes: [4_800_00] },
      { nome: 'Em partes', partes: [4_000_00, 800_00] },
    ])
    expect(c[0].nome).toBe('Bilhete único')
  })
})

describe('radar parado', () => {
  it('até 3 dias sem dado novo ainda vale; no quarto, parou', () => {
    expect(diasSemDado('2031-03-10', '2031-03-13')).toBe(3)
    expect(radarParado('2031-03-10', '2031-03-13')).toBe(false)
    expect(radarParado('2031-03-10', '2031-03-14')).toBe(true)
  })
  it('conta certo na virada do mês e do ano', () => {
    expect(diasSemDado('2031-12-30', '2032-01-02')).toBe(3)
    expect(diasSemDado('2031-03-10', '2031-03-01')).toBe(0)
  })
})

describe('contra o teto da viagem', () => {
  it('sem o custo de lá não diz que cabe', () => {
    expect(contraOTeto({ passagens: 6_000_00, custoDeLa: null }, 50_000_00, null)).toEqual({
      tipo: 'falta o custo de la',
    })
  })
  it('julga o custo cheio, não só a passagem', () => {
    // Dona Zilda (inventada): teto de 10.000, passagens de 6.000 e 5.500 de custo lá. A passagem cabe; a viagem não.
    expect(contraOTeto({ passagens: 6_000_00, custoDeLa: 5_500_00 }, 10_000_00, null)).toEqual({
      tipo: 'fora do teto',
      custoCheio: 11_500_00,
      passa: 1_500_00,
    })
    expect(contraOTeto({ passagens: 6_000_00, custoDeLa: 4_000_00 }, 10_000_00, null)).toEqual({
      tipo: 'cabe agora',
      custoCheio: 10_000_00,
    })
  })
  it('se passa do teto mas cabe mais adiante, diz o mês', () => {
    expect(contraOTeto({ passagens: 6_000_00, custoDeLa: 5_500_00 }, 10_000_00, '2031-08')).toEqual({
      tipo: 'cabe em',
      custoCheio: 11_500_00,
      mes: '2031-08',
    })
  })
})

const radar = (x: Record<string, unknown>) => ({
  id: 'r1',
  destino: 'Cidade do exemplo',
  rota: 'internacional',
  pessoas: 7,
  ida: '2031-06-01',
  volta: '2031-06-10',
  porPessoa: 3_900_00,
  meta: 4_000_00,
  tipico: 5_000_00,
  segundaFonte: 3_950_00,
  cotacoes: 12,
  ...x,
})

describe('ler o resumo do dia', () => {
  it('lixo, lista faltando ou data quebrada não valem', () => {
    expect(lerResumoDoRadar(null)).toBeNull()
    expect(lerResumoDoRadar('texto')).toBeNull()
    expect(lerResumoDoRadar({ vistoEm: '2031-03-10' })).toBeNull()
    expect(lerResumoDoRadar({ vistoEm: 'ontem', radares: [] })).toBeNull()
  })
  it('pula radar quebrado ou repetido e guarda o resto', () => {
    const lido = lerResumoDoRadar({
      vistoEm: '2031-03-10',
      radares: [radar({}), radar({ id: 'r1' }), radar({ id: 'r2', porPessoa: -5 }), radar({ id: 'r3', rota: 'lua' })],
    })
    expect(lido?.radares.map(r => r.id)).toEqual(['r1'])
  })
  it('só passam os campos da lista: link, aviso e observação ficam de fora', () => {
    const lido = lerResumoDoRadar({
      vistoEm: '2031-03-10',
      radares: [
        radar({ manage_url: 'https://exemplo.test/?key=segredo', alert_method: 'email', observacao: 'ABC123' }),
      ],
    })
    expect(JSON.stringify(lido)).not.toMatch(/segredo|alert_method|observacao|ABC123|manage_url/)
  })
  it('sem dizer quem viaja, o radar fica, mas sem pessoas', () => {
    const lido = lerResumoDoRadar({ vistoEm: '2031-03-10', radares: [radar({ pessoas: undefined })] })
    expect(lido?.radares[0].pessoas).toBeNull()
  })
})

describe('as linhas para a tela', () => {
  const resumo = (radares: unknown[], vistoEm = '2031-03-10') => {
    const lido = lerResumoDoRadar({ vistoEm, radares })
    if (!lido) throw new Error('resumo de teste inválido')
    return lido
  }
  it('achado nas duas fontes é oportunidade, com o total do grupo', () => {
    const [l] = linhasDoRadar(resumo([radar({})]), '2031-03-10')
    expect(l.oportunidade).toBe(true)
    expect(l.total).toBe(27_300_00)
    expect(l.abaixoDoTipico).toBe(22)
  })
  it('achado que perde para o vizinho não é oportunidade', () => {
    const vizinho = { nome: 'Capital vizinha', porPessoa: 3_000_00, terraPorPessoa: 150_00 }
    const [l] = linhasDoRadar(resumo([radar({ vizinho })]), '2031-03-10')
    expect(l.situacao).toBe('achado')
    expect(l.contraVizinho?.perde).toBe(true)
    expect(l.oportunidade).toBe(false)
  })
  it('radar parado não mostra oportunidade nenhuma', () => {
    const linhas = linhasDoRadar(resumo([radar({})]), '2031-03-20')
    expect(linhas.every(l => !l.oportunidade)).toBe(true)
  })
  it('sem quem viaja não há total', () => {
    const [l] = linhasDoRadar(resumo([radar({ pessoas: null })]), '2031-03-10')
    expect(l.total).toBeNull()
  })
  it('vem primeiro a oportunidade, depois o resto pela situação', () => {
    const linhas = linhasDoRadar(
      resumo([
        radar({ id: 'caro', destino: 'Caro', porPessoa: 5_400_00 }),
        radar({ id: 'bom', destino: 'Bom', porPessoa: 4_800_00 }),
        radar({ id: 'achado', destino: 'Achado' }),
        radar({ id: 'conferir', destino: 'Conferir', segundaFonte: null }),
        radar({ id: 'quase', destino: 'Quase', porPessoa: 4_300_00 }),
      ]),
      '2031-03-10',
    )
    expect(linhas.map(l => l.id)).toEqual(['achado', 'conferir', 'quase', 'bom', 'caro'])
  })
})

describe('a mensagem para o agente de viagem', () => {
  const linha = (x: Record<string, unknown>) => {
    const lido = lerResumoDoRadar({ vistoEm: '2031-03-10', radares: [radar(x)] })
    if (!lido) throw new Error('resumo de teste inválido')
    return linhasDoRadar(lido, '2031-03-10')[0]
  }
  it('leva destino, preço por pessoa, datas, quantos viajam e o total', () => {
    expect(mensagemParaOAgente(linha({}))).toBe(
      'Olá! Vi passagem para Cidade do exemplo por R$ 3.900 por pessoa, ida e volta. Datas: 01/06/2031 a 10/06/2031. ' +
        'Somos 7 pessoas: R$ 27.300 no total. ' +
        'Consegue esse preço ou melhor, com mala e assentos juntos? Antes de emitir, me confirme o valor final.',
    )
  })
  it('sem datas e sem quem viaja, não inventa', () => {
    const m = mensagemParaOAgente(linha({ ida: null, volta: null, pessoas: null }))
    expect(m).not.toMatch(/Datas|Somos|no total/)
  })
})

describe('o que a tela diz de cada radar', () => {
  const linhas = (lista: Record<string, unknown>[], hoje = '2031-03-10') => {
    const lido = lerResumoDoRadar({ vistoEm: '2031-03-10', radares: lista.map((x, i) => radar({ id: 'r' + i, ...x })) })
    if (!lido) throw new Error('resumo de teste inválido')
    return linhasDoRadar(lido, hoje)
  }
  it('só o achado que vale ganha o nome de oportunidade', () => {
    expect(rotuloDoRadar(linhas([{}])[0])).toEqual({ texto: 'Oportunidade', tom: 'ok' })
  })
  it('achado que perde para o vizinho avisa, em vez de comemorar', () => {
    const l = linhas([{ vizinho: { nome: 'Vizinho', porPessoa: 300000, terraPorPessoa: 20000 } }])[0]
    expect(rotuloDoRadar(l)).toEqual({ texto: 'Mais barato pelo vizinho', tom: 'warn' })
  })
  it('achado com o radar parado é preço velho', () => {
    expect(rotuloDoRadar(linhas([{}], '2031-03-20')[0]).texto).toBe('Preço velho, esperar o radar')
  })
  it('as outras situações têm nome de casa e não ganham o tom bom', () => {
    const nomes = linhas([
      { segundaFonte: null },
      { porPessoa: 430000 },
      { porPessoa: 470000 },
      { porPessoa: 520000 },
    ]).map(l => rotuloDoRadar(l))
    expect(nomes.map(n => n.texto)).toEqual([
      'Falta conferir em outra fonte',
      'Quase lá',
      'Preço bom, ainda não é oportunidade',
      'Acima do preço típico',
    ])
    expect(nomes.some(n => n.tom === 'ok')).toBe(false)
  })
  it('quanto falta para a meta nunca fica negativo', () => {
    expect(faltaParaAMeta({ porPessoa: 430000, meta: 400000 })).toBe(30000)
    expect(faltaParaAMeta({ porPessoa: 390000, meta: 400000 })).toBe(0)
  })
  it('a rodada da equipe conta o que cada um fez', () => {
    const rodada = rodadaDaEquipe(
      linhas([
        {},
        { vizinho: { nome: 'Vizinho', porPessoa: 300000, terraPorPessoa: 20000 } },
        { segundaFonte: null },
        { porPessoa: 520000, segundaFonte: null },
      ]),
    )
    expect(rodada.map(t => t.quem)).toEqual(['sonhadora', 'cartao', 'contador', 'colchao', 'comprador', 'secretaria'])
    expect(rodada[0].fez).toBe('Vigiou 4 radares. 1 está no preço de oportunidade.')
    expect(rodada[1].fez).toBe('Conferiu 2 preços em outra fonte. 1 ainda falta conferir.')
    expect(rodada[2].fez).toBe('Comparou 1 destino com o vizinho por terra. 1 sai mais barato pelo vizinho.')
    expect(rodada[4].fez).toBe('Deixou 1 mensagem pronta para o agente de viagem. Quem envia é você.')
  })
  it('rodada sem achado não promete mensagem', () => {
    const rodada = rodadaDaEquipe(linhas([{ porPessoa: 520000 }]))
    expect(rodada[0].fez).toBe('Vigiou 1 radar. Nenhum no preço de oportunidade.')
    expect(rodada[2].fez).toBe('Nenhum destino com vizinho para comparar nesta rodada.')
    expect(rodada[4].fez).toBe('Sem oportunidade, não há mensagem para o agente de viagem.')
  })
})

describe('o arquivo do botão Atualizar radar', () => {
  it('arquivo bom vira resumo só com os campos conhecidos', () => {
    const texto = JSON.stringify({
      vistoEm: '2031-03-10',
      canal: 'segredo-do-alerta',
      radares: [radar({ manage_url: 'https://exemplo.test/?key=segredo', localizador: 'ABC123' })],
    })
    const lido = resumoDoArquivo(texto)
    expect(lido?.radares).toHaveLength(1)
    expect(JSON.stringify(lido)).not.toMatch(/segredo|ABC123|exemplo\.test/)
  })
  it('texto quebrado, outro tipo de arquivo ou arquivo grande demais não valem', () => {
    expect(resumoDoArquivo('isto não é json')).toBeNull()
    expect(resumoDoArquivo(JSON.stringify({ gastos: [] }))).toBeNull()
    expect(resumoDoArquivo(' '.repeat(1_000_001))).toBeNull()
  })
})
