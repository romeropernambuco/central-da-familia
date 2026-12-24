// O que a regra do dinheiro aplicado lê e guarda. Só a peça que já conferiu o casal e o olho aberto usa este arquivo.
import { useMemo, useState } from 'react'
import { useAcoes, useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useFuturo, useGuardado } from '../app/useDados2'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { useMembros } from '../app/useMembros'
import {
  comEntendi,
  comTaxa,
  dinheirosAplicados,
  efeitoDaTroca,
  lerRegra,
  taxaDosBancos,
  type Dinheiro,
  type OutroInvestimento,
  type RegraDaCasa,
} from '../lib/dinheiroAplicado'
import { hojeRecife } from '../lib/formato'
import { entradaDoCenario } from '../lib/futuroReceitas'
import { lerSaldo } from '../lib/resumo/leituras'
import { efeitoNoPlano } from '../lib/tudoQueRende'

/** O motor pode não ter o que calcular: sem conta possível, a tela diz isso em vez de inventar. */
function tentarConta<T>(conta: () => T): T | null {
  try {
    return conta()
  } catch {
    return null
  }
}

function useRegra() {
  const [cru, salvar, falha, lido] = useConfig<unknown>('dinheiro_aplicado', {})
  const [gravando, setGravando] = useState(false)
  const [naoSalvou, setNaoSalvou] = useState(false)
  const regra = lerRegra(cru)
  const gravar = async (nova: RegraDaCasa) => {
    if (gravando) return false
    setGravando(true)
    const ok = await salvar(nova)
    setGravando(false)
    setNaoSalvou(!ok)
    return ok
  }
  return { regra, gravar, gravando, naoSalvou, falha, lido }
}

export function useDinheiroAplicado() {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const { recarregar } = useAcoes()
  const hoje = hojeRecife()
  const { g, estado, atualizar } = useGuardado()
  const { ent, estado: estadoDoPlano } = useFuturo()
  const { regra, gravar, gravando, naoSalvou, falha, lido } = useRegra()
  const membros = useMembros()
  const temSaldo = !!api.saldosConta
  const saldo = useLeituraRemota(
    'carteira:saldo',
    temSaldo ? () => lerSaldo(api, familia!.id) : null,
    [api, versao],
    'resumo-familia:saldoConta',
  )
  const plano = useMemo(() => ent && tentarConta(() => entradaDoCenario(ent, 'garantido')), [ent])
  const falhou = !!falha || !!saldo.erro || estado === 'erro' || estado === 'desligado'
  const repetir = () => {
    atualizar()
    saldo.repetir()
    void recarregar()
  }
  // sem o plano a conta continua, mas o imposto depende dele: espera a resposta, boa ou ruim
  const esperando = !g || !lido || (temSaldo && !saldo.dado) || estadoDoPlano === 'buscando'
  if (falhou || esperando) return { falhou, repetir, dados: null }

  const eu = familia!.membroId ?? ''
  const casal = membros.lista.filter(m => m.papel === 'casal' && m.id !== eu)
  const banco = taxaDosBancos(g)
  return {
    falhou,
    repetir,
    dados: {
      hoje,
      banco,
      lista: dinheirosAplicados({
        guardado: g,
        doPlano: plano?.aplicacoes ?? [],
        saldoDaConta: saldo.dado?.contas.length ? saldo.dado.saldo.valor : null,
        regra,
        hoje,
      }),
      eu,
      leitores: [{ id: eu, nome: familia!.membroNome || 'Você' }, ...casal].map(m => ({
        id: m.id,
        nome: m.nome,
        leu: regra.entendi[m.id] ?? null,
      })),
      gravando,
      naoSalvou,
      informar: (id: string, pct: number | null) => gravar(comTaxa(regra, id, pct, hoje)),
      entendi: (sim: boolean) => gravar(comEntendi(regra, eu, sim ? hoje : null)),
      /** quanto 2029 perde por mês se o valor for gasto; null = não deu para calcular */
      perde2029: (valor: number) => {
        const efeito = plano && tentarConta(() => efeitoNoPlano(plano, { agora: -valor }))
        return efeito === null ? null : Math.max(0, -efeito)
      },
      troca2029: (valor: number, d: Dinheiro & { porDia: number }, o: OutroInvestimento) =>
        plano && tentarConta(() => efeitoDaTroca(plano, valor, d, o, banco.dia)),
    },
  }
}
export type DadosDoAplicado = NonNullable<ReturnType<typeof useDinheiroAplicado>['dados']>
