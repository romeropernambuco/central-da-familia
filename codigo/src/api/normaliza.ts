// Arruma as respostas do banco no formato que as telas usam. Sem Supabase aqui: dá pra testar sozinho.
import type {
  CasaDaEquipe,
  CupomLido,
  Envelope,
  Lancamento,
  NovoLancamento,
  RecebimentoTela,
  ResumoHoje,
  TipoRecebimento,
} from './tipos'
import { cru, lista } from './cru'
import { hojeRecife } from '../lib/formato'
import { funcaoNaoExiste } from './erros'

import { registrarContrato } from '../lib/resumo/contrato'

const num = (v: unknown) => Number(v) || 0

export function normalizaResumo(bruto: unknown): ResumoHoje {
  const r = cru(bruto)
  return registrarContrato(
    {
      pode_gastar_hoje: num(r.pode_gastar_hoje),
      livre_mes: num(r.livre_mes),
      colchao: num(r.colchao),
      dias_restantes: num(r.dias_restantes),
      // equipe da casa: o banco manda {so_nomes: true} e só id, nome, regra e casa de cada envelope (nenhum número)
      ...(r.so_nomes ? { so_nomes: true } : {}),
      envelopes: lista(r.envelopes).map(e =>
        registrarContrato(
          {
            // os campos que a tela só repassa (id, nome, regra, casa) seguem como vieram
            ...(e as unknown as Envelope),
            limite_mes: num(e.limite_mes),
            gasto_mes: num(e.gasto_mes),
            livre: num(e.livre),
            // C1 (revisão E2/E3): o banco (f_03) manda dono: {membro_id, nome} ou null; a tela mostra o nome e trava pelo id
            ...('dono' in (e || {})
              ? {
                  dono:
                    e.dono == null
                      ? null
                      : typeof e.dono === 'string'
                        ? e.dono
                        : cru(e.dono).nome == null
                          ? null
                          : String(cru(e.dono).nome),
                  dono_id:
                    e.dono && typeof e.dono === 'object' && cru(e.dono).membro_id != null
                      ? String(cru(e.dono).membro_id)
                      : ((e.dono_id ?? null) as string | null),
                }
              : {}),
            ...(typeof e.escreve === 'boolean' ? { escreve: e.escreve } : {}),
            limite_base: e.limite_base == null ? undefined : num(e.limite_base),
            colchao_meta: e.colchao_meta == null ? undefined : num(e.colchao_meta),
            // por dia: o banco manda valor_dia (o dia inteiro) e hoje (o dia menos o que já saiu hoje). O app mostra o que ainda pode.
            valor_dia:
              e.regra === 'diario'
                ? e.hoje != null
                  ? num(e.hoje)
                  : e.valor_dia != null
                    ? num(e.valor_dia)
                    : undefined
                : undefined,
            valor_dia_inteiro: e.regra === 'diario' && e.valor_dia != null ? num(e.valor_dia) : undefined,
            teto_semana: e.teto_semana == null ? undefined : num(e.teto_semana),
            gasto_semana: e.gasto_semana == null ? undefined : num(e.gasto_semana),
          },
          e,
          [],
          r.so_nomes
            ? []
            : [
                'limite_mes',
                'gasto_mes',
                'livre',
                ...[
                  'hoje',
                  'valor_dia',
                  'limite_base',
                  'colchao_meta',
                  'teto_semana',
                  'gasto_semana',
                  'gasto_hoje',
                  'parcelas_mes',
                ].filter(c => e[c] != null),
              ],
        ),
      ),
      explicacao: lista(r.explicacao).map(x => ({ linha: String(x.linha), valor: num(x.valor) })),
    },
    Array.isArray(r.envelopes) ? r : { ...r, envelopes: undefined },
    ['envelopes'],
    r.so_nomes ? [] : ['pode_gastar_hoje', 'livre_mes', 'colchao', 'dias_restantes'],
  )
}

export function normalizaCasa(bruto: unknown): CasaDaEquipe {
  const r = cru(bruto),
    gas = cru(r.gas),
    presenca = cru(r.presenca)
  return {
    hoje: (r.hoje as string) || hojeRecife(),
    eu: (r.eu ?? null) as string | null,
    lista: lista(r.lista).map(i => ({ id: String(i.id), nome: String(i.nome || ''), ok: !!i.ok })),
    comprado: lista(r.comprado).map(c => ({ data: String(c.data), nome: String(c.nome) })),
    prestadores: lista(r.prestadores).map(p => ({
      id: String(p.id),
      nome: String(p.nome || ''),
      servico: String(p.servico || ''),
      dia: Number(p.dia) || 0,
      proxima_visita: String(p.proxima_visita),
      ultima_vez: (p.ultima_vez as string) || null,
    })),
    gas: {
      trocas: (gas.trocas as string[]) || [],
      media_dias: (gas.media_dias ?? null) as number | null,
      proxima_troca: (gas.proxima_troca ?? null) as string | null,
      avisar_em: (gas.avisar_em ?? null) as string | null,
    },
    presenca: {
      hoje: (presenca.hoje as string[]) || [],
      meu_ponto: (presenca.meu_ponto as CasaDaEquipe['presenca']['meu_ponto']) || {},
    },
  }
}

/** Lançamento que volta do banco. Pra equipe ele vem sem `valor` (e sem cartão): fica 0 e a tela da equipe nunca mostra. */
export function normalizaLancamento(bruto: unknown): Lancamento {
  const l = cru(bruto)
  return registrarContrato(
    {
      id: String(l.id),
      ...(l.autor != null ? { autor: String(l.autor) } : {}),
      pago_por: l.pago_por == null ? null : String(l.pago_por),
      envelope_id: l.envelope_id as string,
      cartao_id: (l.cartao_id ?? null) as string | null,
      valor: num(l.valor),
      data: String(l.data || ''),
      descricao: (l.descricao ?? null) as string | null,
      apagado_em: (l.apagado_em ?? null) as string | null,
      criado_em: String(l.criado_em || ''),
      ...(Number(l.parcelas) > 1 ? { parcelas: Number(l.parcelas) } : {}),
      ...(l.tipo ? { tipo: String(l.tipo) } : {}),
      ...(l.forma === 'pix' || l.forma === 'especie' ? { forma: l.forma as 'pix' | 'especie' } : {}),
      ...(l.moeda_original
        ? { moeda_original: String(l.moeda_original), valor_original: num(l.valor_original), cambio: num(l.cambio) }
        : {}),
    },
    bruto,
    ['data'],
    ['valor'],
  )
}

export function normalizaCupom(bruto: unknown): CupomLido {
  const j = cru(bruto)
  return {
    itens: lista(j.itens).map(i => ({
      nome: String(i.nome || 'Item'),
      valor: num(i.valor),
      qtd: (i.qtd ?? null) as number | null,
    })),
    total: num(j.total),
    data: (j.data as string) || null,
    loja: (j.loja as string) || null,
    aviso: j.aviso as string | undefined,
    soma_dos_itens: j.soma_dos_itens == null ? undefined : num(j.soma_dos_itens),
    total_confere: typeof j.total_confere === 'boolean' ? j.total_confere : undefined,
  }
}

export type RpcCru = (
  nome: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>

/**
 * Lançar com a chave do toque. Funciona antes e depois de o dono rodar o SQL pendente:
 * 1º produto.lancar_com_chave; se o banco não tiver essa função, produto.lancar com o parâmetro `chave` (bloco 5).
 * Nunca cai pro lançar sem chave: aí a repetição depois de 10 s voltaria a gravar em dobro.
 */
export async function lancarComChave(
  rpc: RpcCru,
  n: NovoLancamento,
): Promise<{ data: unknown; error: { message?: string; code?: string } | null }> {
  // E4 (f_04): "parcelas" só vai quando é parcelado; à vista não manda nada (funciona antes e depois da f_04 no banco)
  const args = {
    familia: n.familia,
    envelope: n.envelope,
    valor: n.valor,
    chave: n.chave,
    data: n.data,
    descricao: n.descricao || null,
    cartao: n.cartao || null,
    segundos: n.segundos ?? null,
    ...((n.parcelas || 1) > 1 ? { parcelas: n.parcelas } : {}),
  }
  const r = await rpc('lancar_com_chave', args)
  if (r.error && funcaoNaoExiste(r.error)) return rpc('lancar', args)
  return r
}

/** E5: linha de produto.recebimentos (centavos inteiros, mês como data do dia 1) no formato da tela (reais, 'AAAA-MM'). */
export function normalizaRecebimento(
  bruto: unknown,
  membros: { id: string; nome: string }[],
  eu: string | null,
): RecebimentoTela {
  const r = cru(bruto)
  const mes = (d: unknown) => (d ? String(d).slice(0, 7) : null)
  return registrarContrato(
    {
      id: String(r.id),
      dono_membro: String(r.dono_membro),
      dono_nome: membros.find(m => m.id === String(r.dono_membro))?.nome ?? null,
      descricao: String(r.descricao || ''),
      valor: num(r.valor_centavos) / 100,
      mes_previsto: mes(r.mes_previsto) || '',
      mes_novo: mes(r.mes_novo),
      tipo: ['salario', 'contrato', 'retorno', 'outro'].includes(r.tipo as string)
        ? (r.tipo as TipoRecebimento)
        : 'outro',
      certo: !!r.certo,
      recebido_em: (r.recebido_em ?? null) as string | null,
      valor_recebido: r.valor_recebido_centavos == null ? null : num(r.valor_recebido_centavos) / 100,
      meu: !!eu && String(r.dono_membro) === eu,
    },
    bruto,
    ['id', 'mes_previsto'],
    ['valor_centavos', ...(r.valor_recebido_centavos == null ? [] : ['valor_recebido_centavos'])],
  )
}

/** f_12: o que reajuste_situacao (e reajuste_votar) devolve, no formato da tela. Centavos continuam centavos. */
export function normalizaReajuste(bruto: unknown): import('./tipos').ReajusteSituacao {
  const r = cru(bruto),
    aberto = cru(r.voto_aberto)
  const n = (v: unknown) => (v == null ? null : Number(v))
  return {
    mes_vigencia: String(r.mes_vigencia || '').slice(0, 7),
    aprovado: !!r.aprovado,
    teto_aprovado: n(r.teto_aprovado_centavos),
    ipca_aprovado: r.ipca_aprovado == null ? null : String(r.ipca_aprovado),
    vale_a_partir: r.vale_a_partir ? String(r.vale_a_partir).slice(0, 7) : null,
    ja_vale: !!r.ja_vale,
    aplicar_ate: r.aplicar_ate ? String(r.aplicar_ate).slice(0, 10) : null,
    vencido: !!r.vencido,
    votos: lista(r.votos).map(v => ({
      membro_id: String(v.membro_id),
      nome: String(v.nome ?? ''),
      teto: Number(v.teto_centavos) || 0,
      ipca: v.ipca == null ? null : String(v.ipca),
      votou_em: String(v.votou_em ?? ''),
    })),
    faltam: lista(r.faltam).map(v => ({ membro_id: String(v.membro_id), nome: String(v.nome ?? '') })),
    voto_aberto: aberto.mes_vigencia
      ? {
          mes_vigencia: String(aberto.mes_vigencia).slice(0, 7),
          teto: Number(aberto.teto_centavos) || 0,
          ipca: aberto.ipca == null ? null : String(aberto.ipca),
          votou: lista(aberto.votou).map(v => ({
            membro_id: String(v.membro_id),
            nome: String(v.nome ?? ''),
          })),
        }
      : null,
  }
}
