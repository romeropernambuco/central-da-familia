// As frases e as perguntas ao motor da aba Desejos. A tela só mostra o que sai daqui; nenhuma conta de 2029 é feita aqui.
import type { DesejoTela, NovoDesejo, SituacaoDesejo } from '../api/tipos'
import { mesAno } from './Linha2028'
import { comDesejo, semDesejo } from '../lib/efeitoDoDesejo'
import { centavos, mesCurto, plural, reais } from '../lib/formato'
import { avaliarAntecipacao, cabeDesejo, futuro, type Desejo, type FuturoEntrada } from '../lib/futuro'
import { folgaNoMes } from '../lib/gordura'
import { mesMais } from '../lib/plano'

export const SITUACAO: { v: SituacaoDesejo; nome: string }[] = [
  { v: 'pensando', nome: 'Pensando' },
  { v: 'combinado', nome: 'Combinado' },
  { v: 'feito', nome: 'Feito' },
  { v: 'desisti', nome: 'Desisti' },
]

const r$ = (c: number) => reais(Math.abs(c) / 100)

/** O desejo no formato do motor (centavos, 'AAAA-MM'). Sem conta: só troca de formato. */
export function desejoDoMotor(d: NovoDesejo, id = 'novo', dono = ''): Desejo {
  const nada = d.volta_de === 'nada'
  return {
    id,
    dono,
    valor: Math.round(d.valor * 100),
    mes: d.mes,
    volta_de: d.volta_de,
    volta: nada ? 0 : Math.round(d.volta * 100),
    volta_mes: nada ? null : d.volta_mes,
    antecipado: d.volta_de === 'contrato' && d.antecipado != null ? Math.round(d.antecipado * 100) : null,
    volta_certa: d.volta_de === 'contrato' ? true : !nada && d.volta_certa,
  }
}

export const daTelaProMotor = (d: DesejoTela): Desejo => ({
  ...desejoDoMotor(d, d.id, d.dono_membro),
  situacao: d.situacao,
})

/** As frases do "cabe?" a partir do que o motor devolveu (até 3 frases curtas, nunca sinal de menos nem vermelho). */
/** C3 (pacote 2): a resposta em 1 palavra, antes da conta. Os 4 casos do motor, sem inventar um 5º. */
export function seloDesejo(situacao: ReturnType<typeof cabeDesejo>['situacao']): string {
  return situacao === 'cabe'
    ? 'Cabe'
    : situacao === 'cabe, mas tira'
      ? 'Aperta'
      : situacao === 'ainda nao cabe'
        ? 'Ainda não'
        : 'Apertado'
}

export function frasesDesejo(
  c: ReturnType<typeof cabeDesejo>,
  d: Desejo,
  antecipa?: ReturnType<typeof avaliarAntecipacao> | null,
  periodo?: { inicio: string; fim: string },
): { titulo: string; ok: boolean; linhas: string[]; selo: string } {
  const linhas: string[] = []
  let titulo: string, ok: boolean
  // modo renda (depois da virada, QA E11): sem linha até 2028; compara o dinheiro guardado de hoje com o piso
  const renda = c.modo === 'renda'
  const de = renda ? 'da renda' : 'da renda de 2029'
  // até onde o plano conferiu, dito no próprio título (regra do dono: claro e curto, sem "Verificado de… até…")
  const ate = periodo ? mesAno(periodo.fim) : '12/2028'
  // o caixa só é conferido até a virada: dizer "cabe no plano até 12/2028" de uma compra de 2029 seria falso
  const depoisDoPlano = !renda && !!periodo && d.mes > periodo.fim
  if (depoisDoPlano && (c.situacao === 'cabe' || c.situacao === 'cabe, mas tira')) {
    titulo = `Marcado para ${mesAno(d.mes)}, depois de ${ate}.`
    ok = c.situacao === 'cabe'
    linhas.push(`O caixa até ${ate} não muda: a compra sai do dinheiro que vai render em 2029.`)
  } else if (c.situacao === 'cabe') {
    titulo = renda ? 'Cabe.' : `Cabe no plano até ${ate}.`
    ok = true
    linhas.push(
      renda
        ? 'O dinheiro guardado fica acima do piso e a renda cobre o mês.'
        : 'O caixa fica acima do piso em todos os meses.',
    )
  } else if (c.situacao === 'cabe, mas tira') {
    // o quanto tira vem logo depois ("Tira R$ X por mês da renda de 2029, para sempre"): o título não repete
    titulo = renda ? 'Cabe, mas tira da renda.' : `Cabe no plano até ${ate}.`
    ok = false
    linhas.push(
      renda
        ? 'O dinheiro guardado fica acima do piso, mas a renda deixa de cobrir o mês.'
        : 'O caixa fica acima do piso, mas sobra menos para 2029.',
    )
  } else if (c.situacao === 'ainda nao cabe') {
    titulo = renda ? 'Ainda não cabe.' : `Ainda não cabe no plano até ${ate}.`
    ok = false
    if (renda) linhas.push('Com ele, o dinheiro guardado fica abaixo do piso.')
    else {
      linhas.push(
        `Em ${mesAno(c.primeiro_mes_abaixo!)} o caixa fica abaixo do piso.`,
        c.caberia_em
          ? `Cabe a partir de ${mesAno(c.caberia_em)}.`
          : 'Até 12/2028 não cabe: só com mais dinheiro entrando.',
      )
      if (c.apertado_sem_desejo)
        linhas.push(`Mesmo sem este desejo, em ${mesAno(c.apertado_sem_desejo)} o caixa já fica abaixo do piso.`)
    }
  } else {
    titulo = renda ? 'O caixa já está apertado.' : `Até ${ate}, o caixa já está apertado.`
    ok = false
    linhas.push(
      renda
        ? 'Mesmo sem este desejo, o dinheiro guardado já está abaixo do piso.'
        : `Mesmo sem este desejo, em ${mesAno(c.apertado_sem_desejo!)} o caixa fica abaixo do piso.`,
    )
  }
  const t = c.tira_por_mes_2029
  linhas.push(
    t === null
      ? 'Hoje o rendimento não repõe a inflação.'
      : t > 0
        ? `Tira ${r$(t)} por mês ${de}, para sempre.`
        : t < 0
          ? `Volta mais do que sai: soma ${r$(t)} por mês na ${de.slice(3)}.`
          : `Não muda a ${de.slice(3)}.`,
  )
  if (d.volta_de !== 'nada' && d.volta_de !== 'contrato' && !d.volta_certa)
    linhas.push('A volta não é certa: só entra na conta quando vier.')
  // M3: a antecipação mostra quanto se perde (valor em 2029 e por mês, do motor), nunca com sinal
  if (antecipa) {
    const pm = antecipa.impacto_renda_mensal
    linhas.push(
      antecipa.leitura === 'antecipar custa mais do que o caixa rende'
        ? `Adiantar não compensa: perde ${r$(antecipa.efeito_na_virada)} até 2029${pm ? ` e tira ${r$(pm)} por mês da renda de 2029` : ''}.`
        : `Adiantar compensa: o desconto custa menos do que o dinheiro rende${pm ? ` e soma ${r$(pm)} por mês na renda de 2029` : ''}.`,
    )
  }
  return { titulo, ok, linhas, selo: seloDesejo(c.situacao) }
}

/** Gráfico C: a linha do caixa sem e com o desejo. Só chama futuro() 2 vezes (o motor faz a conta). */
export function linhasDoDesejo(entrada: FuturoEntrada, d: Desejo) {
  try {
    const sem = futuro(semDesejo(entrada, d.id)),
      com = futuro(comDesejo(entrada, d))
    if (sem.modo === 'renda' || !sem.linha.length) return null
    return {
      sem: sem.linha,
      com: com.linha,
      rendaSem: sem.patrimonio_necessario === null ? null : sem.renda_sustentavel,
      rendaCom: com.patrimonio_necessario === null ? null : com.renda_sustentavel,
    }
  } catch {
    return null
  }
}

/** O motor responde "cabe?" pra 1 desejo. `semEste`: tira o próprio desejo da entrada (ele já está na lista da família). */
export function avaliar(entrada: FuturoEntrada, d: Desejo, semEste = false) {
  const e = semEste ? { ...entrada, desejos: entrada.desejos.filter(x => x.id !== d.id) } : entrada
  try {
    const c = cabeDesejo(e, d)
    const p = entrada.parametros
    const antecipa =
      d.volta_de === 'contrato' && d.antecipado != null && d.volta_mes
        ? avaliarAntecipacao(d.antecipado, d.mes, d.volta, d.volta_mes, {
            taxa_bruta_ano: p.taxa_bruta_ano,
            aliq_proj: p.aliq_proj,
            virada: p.virada,
            taxa_real_trabalho: p.taxa_real_trabalho,
          })
        : null
    const f = frasesDesejo(c, d, antecipa, {
      inicio: entrada.hoje.slice(0, 7),
      fim: mesMais(entrada.parametros.virada, -1),
    })
    const g = fraseGorduraDoDesejo(e, d)
    return { ...f, linhas: g ? [...f.linhas, g] : f.linhas, caberiaEm: c.caberia_em }
  } catch {
    return null
  }
}

/**
 * Gordura x lucro da gordura (regra do dono, 22/11): o desejo sai da sobra ou come a gordura? Olha o mês do desejo na
 * linha do plano, com o desejo dentro, e a gordura em valor de hoje (a mesma régua do Guardado e da viagem). Depois da
 * virada: nada a dizer. As duas frases dizem "gordura": a tela as escolhe por essa palavra.
 */
export function fraseGorduraDoDesejo(e: FuturoEntrada, d: Desejo): string | null {
  const linha = futuro({ ...e, desejos: [...e.desejos, d] }).linha
  const folga = folgaNoMes(linha, d.mes, e.parametros.ipca_ano)
  if (folga === null) return null
  return folga >= 0 ? 'Sai da sobra: a gordura fica inteira.' : `Come ${reais(-folga / 100)} da gordura.`
}

/** Filha: sem 2029. Só "dá pra comprar com o seu": neste mês, o que sobra; num mês que vem, o limite dela daquele mês. */
export function fraseDaFilha(valor: number, livre: number, limite: number, mesQueVem = false): string {
  if (!mesQueVem && valor <= Math.max(0, livre) + 0.005)
    return `Dá para comprar com o seu: sobram ${reais(centavos(livre - valor))} no seu mês.`
  if (mesQueVem && valor <= limite + 0.005)
    return `Dá para comprar com o seu: cabe no seu limite daquele mês (${reais(limite)}), se você guardar o limite daquele mês para isso.`
  if (limite <= 0) return 'Passa do que sobra no seu mês. Converse com os pais.'
  const n = Math.ceil(valor / limite)
  return `Passa do ${mesQueVem ? 'seu limite do mês' : `que sobra no seu mês (${reais(Math.max(0, livre))})`}. Com o seu limite de ${reais(limite)}, são ${plural(n, 'mês', 'meses')} juntando tudo. Converse com os pais.`
}

/** Na lista, só o que decide: por que não cabe, quanto tira por mês, o contrato adiantado e a gordura. */
export function linhasNaLista(r: { ok: boolean; linhas: string[] }): string {
  return [
    ...(r.ok ? [] : r.linhas.filter(x => !/acima do piso/.test(x) && /piso|Cabe a partir|não cabe/.test(x))),
    ...r.linhas.filter(x => /por mês (da|na) renda|muda a renda|não repõe/.test(x) && !/^Adiantar/.test(x)),
    ...r.linhas.filter(x => /^Adiantar/.test(x)),
    // gordura x lucro: sai da sobra ou come a gordura
    ...r.linhas.filter(x => /gordura/.test(x)),
  ].join(' ')
}

/** De onde o dinheiro volta, em uma linha. Vazio quando não volta. */
export function voltaDoDesejo(d: DesejoTela): string {
  if (d.volta_de === 'nada') return ''
  const quando = mesCurto((d.volta_mes || d.mes) + '-01')
  return d.volta_de === 'contrato'
    ? ` · contrato adiantado: entra ${reais(d.antecipado || 0)} no lugar de ${reais(d.volta)} em ${quando}`
    : ` · volta ${reais(d.volta)} em ${quando}${d.volta_certa ? '' : ', se vier'}`
}
