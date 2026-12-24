// Junta o que o Ensaio de 2029 precisa: os gastos de verdade (até 12 meses fechados e o mês de hoje), a lista do que muda
// em janeiro de 2029 e o mês de ensaio marcado. Só é chamado depois da barreira de papel (só o casal).
import { useMemo } from 'react'
import { useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useLeituraRemota } from '../app/useLeituraRemota'
import type { Lancamento } from '../api/tipos'
import { lerContasDoAno } from '../lib/contasDoAno'
import { lerEnsaio, salarioDoEnsaio, situacaoDoEnsaio, type Ensaio } from '../lib/ensaio2029'
import { fimDoMes, hojeRecife } from '../lib/formato'
import type { FuturoEntrada } from '../lib/futuro'
import { mesesFechados, provaDoGasto, type LancamentoDaProva } from '../lib/provaDoGasto'
import { lerLancamentosMes } from '../lib/resumo/leituras'
import { gastoDoMes } from '../lib/separacao'
import { novoUuid } from '../lib/seguro'
import { faltaCom, lerVirada, sugerirGasto2029, type ItemDaVirada } from '../lib/virada2029'

/** A tela de Parâmetros escuta este aviso e leva o número ao campo "Gasto por mês em 2029". Não grava nada. */
export const AVISO_USAR_NUMERO = 'central:usar-gasto-2029'

export function useEnsaio2029(x: {
  entrada: FuturoEntrada
  /** o salário de 2029 por mês, em centavos de 2029 (a renda do Rumo a 2029) */
  renda2029: number
  /** o gasto digitado, em centavos; null = campo vazio (a conta usa o limite do mês) */
  informado: number | null
}) {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  // só a família de exemplo traz meses inventados; no app de verdade este caminho não existe
  const inventado = api.historicoDoEnsaio?.bind(api)
  const exemplo = !!inventado
  const hoje = hojeRecife()
  const mesHoje = hoje.slice(0, 7)
  const fid = familia!.id
  const leitura = useLeituraRemota<{ lancamentos: LancamentoDaProva[]; contas: string[] }>(
    `${fid}:${mesHoje}:ensaio-2029`,
    async () => {
      // no exemplo, os meses fechados são inventados e só o mês de hoje vem do app
      const meses = [mesHoje, ...(inventado ? [] : mesesFechados(hoje))]
      const [lidos, extra] = await Promise.all([
        Promise.all(meses.map(m => lerLancamentosMes(api, fid, m))),
        inventado ? inventado(hoje) : null,
      ])
      return {
        lancamentos: [...(lidos.flat() as Lancamento[]), ...(extra?.lancamentos ?? [])],
        contas: extra?.contasDoAno ?? [],
      }
    },
    [api, versao],
    'resumo-familia:movimentacaoMes',
  )
  const [contasCru] = useConfig<unknown[]>('contas_ano', [])
  const [viradaCru, salvarVirada, falhaVirada, viradaLida] = useConfig<unknown>('virada_2029', null)
  const [ensaioCru, salvarEnsaio, falhaEnsaio, ensaioLido] = useConfig<unknown>('ensaio_2029', null)
  const contas = useMemo(() => lerContasDoAno(contasCru), [contasCru])
  const virada = useMemo(() => lerVirada(viradaCru), [viradaCru])
  const ensaio = useMemo(() => lerEnsaio(ensaioCru), [ensaioCru])
  const lancamentos = leitura.dado?.lancamentos ?? null
  const contasInventadas = leitura.dado?.contas
  const prova = useMemo(
    () =>
      lancamentos
        ? provaDoGasto({
            informado: x.informado,
            lancamentos,
            contasDoAno: [...contas.map(c => c.nome), ...(contasInventadas ?? [])],
            hoje,
          })
        : null,
    [lancamentos, contas, contasInventadas, x.informado, hoje],
  )
  const sugestao = useMemo(
    () =>
      prova?.estado === 'pronto' && !virada.corrompida
        ? sugerirGasto2029({ realizado: prova.realizado, digitado: x.informado, itens: virada.itens })
        : null,
    [prova, virada, x.informado],
  )
  // efeito em 2029: quanto falta hoje e quanto faltaria com o número sugerido (simulação; nada é gravado)
  const efeito = useMemo(
    () =>
      sugestao?.valido
        ? {
            hoje: faltaCom(x.entrada, x.entrada.parametros.gasto_2029_hoje),
            sugerido: faltaCom(x.entrada, sugestao.sugerido),
          }
        : null,
    [sugestao, x.entrada],
  )
  const { virada: mesDaVirada, ipca_ano } = x.entrada.parametros
  const salarioEm = (mes: string) => salarioDoEnsaio(x.renda2029, mes, mesDaVirada, ipca_ano)
  const situacao = useMemo(() => {
    if (!ensaio || ensaio.mes > mesHoje) return situacaoDoEnsaio({ ensaio, hoje, gasto: null, diasComGasto: 0 })
    // mês mais antigo do que o app leu: não dá para dizer
    const lido =
      lancamentos && (ensaio.mes === mesHoje || mesesFechados(hoje).includes(ensaio.mes)) ? lancamentos : null
    if (!lido) return situacaoDoEnsaio({ ensaio, hoje, gasto: null, diasComGasto: 0 })
    const ate = ensaio.mes === mesHoje ? hoje : fimDoMes(`${ensaio.mes}-01`)
    const dias = new Set(
      lido.filter(l => !l.parcela && !l.apagado_em && l.data?.startsWith(ensaio.mes) && l.data <= ate).map(l => l.data),
    )
    return situacaoDoEnsaio({
      ensaio,
      hoje,
      gasto: Math.round(gastoDoMes(lido, ensaio.mes, ate) * 100),
      diasComGasto: dias.size,
    })
  }, [ensaio, lancamentos, hoje, mesHoje])
  const podeGravarVirada = viradaLida && !virada.corrompida && !falhaVirada
  return {
    exemplo,
    hoje,
    mesHoje,
    carregando: leitura.carregando && !lancamentos,
    falhou: !!leitura.erro && !lancamentos,
    repetir: leitura.repetir,
    prova,
    contas,
    virada,
    falhaVirada,
    podeGravarVirada,
    sugestao,
    efeito,
    situacao,
    ensaioLido: ensaioLido && !falhaEnsaio,
    salarioEm,
    porItem: (i: Omit<ItemDaVirada, 'id'>) =>
      podeGravarVirada ? salvarVirada([...virada.itens, { id: novoUuid(), ...i }]) : Promise.resolve(false),
    tirarItem: (id: string) =>
      podeGravarVirada ? salvarVirada(virada.itens.filter(i => i.id !== id)) : Promise.resolve(false),
    marcar: (mes: string) => {
      const salario = salarioEm(mes)
      if (!ensaioLido || falhaEnsaio || !salario) return Promise.resolve(false)
      const novo: Ensaio = { id: novoUuid(), mes, salario, criado_em: hoje }
      return salvarEnsaio([...(Array.isArray(ensaioCru) ? ensaioCru : []), novo].slice(-12))
    },
    desmarcar: () =>
      ensaioLido && !falhaEnsaio && ensaio && Array.isArray(ensaioCru)
        ? salvarEnsaio(ensaioCru.filter((e: { id?: unknown }) => e?.id !== ensaio.id))
        : Promise.resolve(false),
  }
}

export type EnsaioAberto = ReturnType<typeof useEnsaio2029>
