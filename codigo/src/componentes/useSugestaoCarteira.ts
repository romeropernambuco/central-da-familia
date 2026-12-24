// O que a sugestão da Carteira lê e guarda. Só a peça que já conferiu o casal e o olho aberto usa este arquivo.
import { useMemo, useState } from 'react'
import { useAcoes, useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useCadernoAluguel, useNegocios } from '../app/useCadernos'
import { useConfig } from '../app/useConfig'
import { useFuturo, useGuardado } from '../app/useDados2'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { centavos, hojeRecife } from '../lib/formato'
import type { EfeitoEm2029 } from '../lib/frasesDaCarteira'
import { entradaDoCenario } from '../lib/futuroReceitas'
import { liberacao } from '../lib/liberacao'
import { lerReserva, mapaDaConta, partesDaConta, situacaoReserva } from '../lib/mapaCarteira'
import { lerFaturas, lerRecebimentos, lerSaldo } from '../lib/resumo/leituras'
import {
  comDecisao,
  entradasDoMes,
  linhasDaCarteira,
  pedidoDoMes,
  totaisDaCarteira,
  type Decisao,
} from '../lib/sugestaoCarteira'
import { dinheiroFora, efeitoDaVolta, efeitoDeGuardarTodoMes, efeitoNoPlano, rumoDaCarteira } from '../lib/tudoQueRende'

/** O motor pode não ter o que calcular: sem conta possível, a tela diz isso em vez de inventar. */
function tentarConta<T>(conta: () => T): T | null {
  try {
    return conta()
  } catch {
    return null
  }
}

function usePlano2029() {
  const { ent, estado } = useFuturo()
  const plano = useMemo(() => {
    const e = ent && tentarConta(() => entradaDoCenario(ent, 'garantido'))
    const feitas = new Map<string, number | null>()
    const em2029: EfeitoEm2029 = m => {
      const chave = JSON.stringify([m.agora, m.porMes])
      if (!feitas.has(chave)) feitas.set(chave, e ? tentarConta(() => efeitoNoPlano(e, m)) : null)
      return feitas.get(chave)!
    }
    return {
      e,
      em2029,
      guardarTodoMes: (v: number) => (e ? tentarConta(() => efeitoDeGuardarTodoMes(e, v)) : null),
      rumo: e && tentarConta(() => rumoDaCarteira(e)),
    }
  }, [ent])
  return { ...plano, buscando: estado === 'buscando' }
}

type LinhaDaConfig = Parameters<typeof entradasDoMes>[2]['anotadas']

/** O que o casal já cadastrou em outras telas. */
function useCadastros() {
  const [contasAno, , falha1, lido1] = useConfig<unknown>('contas_ano', [])
  const [viagens, , falha2, lido2] = useConfig<unknown>('viagens', [])
  const [anotadas, , falha3, lido3] = useConfig<LinhaDaConfig>('entradas', [])
  const [reserva, , falha4, lido4] = useConfig<unknown>('reserva_emergencia', {})
  return {
    contasAno,
    viagens,
    anotadas: Array.isArray(anotadas) ? anotadas : [],
    reserva: lerReserva(reserva),
    falhou: [falha1, falha2, falha3, falha4].some(Boolean),
    pronto: lido1 && lido2 && lido3 && lido4,
  }
}

function useLeituras(hoje: string) {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const { recarregar } = useAcoes()
  const id = familia!.id
  const cadastros = useCadastros()
  const faturas = useLeituraRemota(
    `carteira:faturas:${hoje}`,
    () => lerFaturas(api, id, hoje),
    [api, versao],
    'resumo-familia:faturas',
  )
  const temSaldo = !!api.saldosConta
  const saldo = useLeituraRemota(
    'carteira:saldo',
    temSaldo ? () => lerSaldo(api, id) : null,
    [api, versao],
    'resumo-familia:saldoConta',
  )
  const recebidos = useLeituraRemota(
    'carteira:recebidos',
    () => lerRecebimentos(api, id),
    [api, versao],
    'resumo-familia:recebimentos',
  )
  const aluguel = useCadernoAluguel()
  const rua = useNegocios()
  const guardado = useGuardado()
  const guardadoFalhou = guardado.estado === 'erro' || guardado.estado === 'desligado'
  return {
    ...cadastros,
    faturas: faturas.dado,
    saldo: saldo.dado?.contas.length ? saldo.dado.saldo : null,
    recebidos: recebidos.dado,
    caderno: aluguel.caderno,
    negocios: rua.negocios,
    guardado: guardado.g,
    falhou: !!(
      cadastros.falhou ||
      faturas.erro ||
      saldo.erro ||
      recebidos.erro ||
      (api.aluguelCaderno && aluguel.falha) ||
      (api.negocios && rua.falha) ||
      guardadoFalhou
    ),
    pronto:
      cadastros.pronto &&
      !!faturas.dado &&
      (!temSaldo || !!saldo.dado) &&
      !!recebidos.dado &&
      (!api.aluguelCaderno || aluguel.lido) &&
      (!api.negocios || rua.lido) &&
      !!guardado.g,
    repetir: () => {
      faturas.repetir()
      saldo.repetir()
      recebidos.repetir()
      guardado.atualizar()
      // o que o casal cadastrou (useConfig) só é lido de novo quando os dados do dia recarregam
      void recarregar()
    },
  }
}

export function useSugestaoCarteira() {
  const { resumo } = useDadosDoDia()
  const hoje = hojeRecife()
  const mes = hoje.slice(0, 7)
  const l = useLeituras(hoje)
  const plano = usePlano2029()
  const [cru, salvar, falhaDecisoes, lidoDecisoes] = useConfig<unknown>('carteira_decisoes', {})
  const [gravando, setGravando] = useState(false)
  const [naoSalvou, setNaoSalvou] = useState(false)

  async function decidir(id: string, decisao: Decisao | null) {
    if (gravando) return false
    setGravando(true)
    const ok = await salvar(comDecisao(cru, id, decisao, mes))
    setGravando(false)
    setNaoSalvou(!ok)
    return ok
  }

  const falhou = l.falhou || !!falhaDecisoes
  if (falhou || !l.pronto || !resumo || !lidoDecisoes) return { falhou, repetir: l.repetir, dados: null }

  const partes = partesDaConta({
    faturas: l.faturas!.lista,
    contasAno: l.contasAno,
    viagens: l.viagens,
    livreDoMes: resumo.livre_mes,
    hoje,
  })
  const apelidos = Object.fromEntries((plano.e?.imoveis ?? []).map(i => [i.id, i.apelido]))
  const { lista, jaTemDestino } = entradasDoMes(mes, hoje, {
    recebimentos: l.recebidos!.lista,
    fontes: l.recebidos!.fontes,
    controle: l.recebidos!.controle,
    anotadas: l.anotadas,
    caderno: l.caderno,
    apelidos,
  })
  const pedido = pedidoDoMes(partes, resumo.envelopes ?? [], l.saldo && mapaDaConta(l.saldo.valor, partes))
  const conferidoEm = l.saldo?.conferidoEm?.slice(0, 10) ?? null
  const linhas = linhasDaCarteira(lista, pedido, cru, conferidoEm)
  const totais = totaisDaCarteira(linhas)
  const livreHoje = liberacao(l.guardado!.aplicacoes, hoje).livre
  const fora = dinheiroFora(l.negocios, l.recebidos!.lista, hoje)
  return {
    falhou,
    repetir: l.repetir,
    dados: {
      hoje,
      linhas,
      totais,
      pedido,
      jaTemDestino,
      /** chegou dinheiro depois da última conferência do saldo: o livre pode estar menor que o de verdade */
      saldoVelho: !!conferidoEm && lista.some(e => e.data > conferidoEm),
      reserva: {
        meses: l.reserva.meses,
        hoje: situacaoReserva(l.reserva, { livre: livreHoje }),
        depois: situacaoReserva(l.reserva, { livre: centavos(livreHoje + totais.guardaPorFazer) }),
      },
      aplicado: l.guardado!.total,
      livreHoje,
      fora,
      plano,
      volta: plano.e && tentarConta(() => efeitoDaVolta(plano.e!, fora.voltas)),
      decidir,
      gravando,
      naoSalvou,
    },
  }
}
export type DadosDaCarteira = NonNullable<ReturnType<typeof useSugestaoCarteira>['dados']>
