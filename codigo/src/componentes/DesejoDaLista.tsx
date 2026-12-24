// Um desejo na lista: nome, dono, mês, a resposta do plano e o que o dono pode fazer com ele.
// Aqui não se faz conta nem se grava: tudo chega pronto de Desejos.tsx.
import type { ReactNode } from 'react'
import type { DesejoTela } from '../api/tipos'
import { mesCurto } from '../lib/formato'
import { textoPrivado } from '../lib/olho'
import { linhasNaLista, SITUACAO, voltaDoDesejo } from './frasesDoDesejo'
import { Din } from './base'
import type { MudancaDoDesejo } from './ConfirmarDesejo'
import { Icone } from './Icone'

export function DesejoDaLista({
  d,
  dono,
  meta,
  oculto,
  resposta: r,
  repetida,
  fraseDaPessoa,
  quemPaga,
  usarOMes,
  confirmar,
  pedir,
  editar,
}: {
  d: DesejoTela
  /** o nome de quem pediu; só o casal vê */ dono: ReactNode
  /** o botão da meta; só a pessoa da família tem */ meta: ReactNode
  oculto: boolean
  /** o que o plano respondeu; null = fora da conta ou sem números */
  resposta: { ok: boolean; titulo: string; linhas: string[] } | null
  /** a viagem planejada que parece ser a mesma */ repetida: { nome: string } | null
  fraseDaPessoa: string
  quemPaga: ReactNode
  usarOMes: ReactNode
  confirmar: ReactNode
  pedir: (m: MudancaDoDesejo) => void
  editar: () => void
}) {
  return (
    <li
      data-secao="desejo"
      data-entidade={d.id}
      className="li desejo"
      style={{ gridTemplateColumns: '40px minmax(0,1fr) auto' }}
      {...(d.meu ? {} : { 'data-do-outro': textoPrivado(d.dono_nome || '') })}
    >
      <span className="tile">
        <Icone nome="desejo" />
      </span>
      <span className="m">
        <b className="quebra">{textoPrivado(d.nome)}</b>
        <small>
          {dono && <>{dono} · </>}
          {mesCurto(d.mes + '-01')}
          {voltaDoDesejo(d)} · {SITUACAO.find(s => s.v === d.situacao)?.nome.toLowerCase()}
        </small>
        {!oculto && r && (
          <small className={'desejo-cabe ' + (r.ok ? 'ok' : 'warn')}>
            <b>{textoPrivado(r.titulo)}</b> {textoPrivado(linhasNaLista(r))}
          </small>
        )}
        {usarOMes}
        {repetida && <AvisoDeViagem nome={repetida.nome} />}
        {fraseDaPessoa && <small>{textoPrivado(fraseDaPessoa)}</small>}
        {meta}
        {quemPaga}
        {d.meu ? (
          <AcoesDoDesejo d={d} pedir={pedir} editar={editar} />
        ) : (
          <small className="dono-linha">Só {textoPrivado(d.dono_nome || 'quem anotou')} muda este desejo.</small>
        )}
        {confirmar}
      </span>
      <span className="v">
        <Din v={d.valor} />
      </span>
    </li>
  )
}

function AcoesDoDesejo({
  d,
  pedir,
  editar,
}: {
  d: DesejoTela
  pedir: (m: MudancaDoDesejo) => void
  editar: () => void
}) {
  const porFazer = d.situacao === 'pensando' || d.situacao === 'combinado'
  return (
    <span className="pills desejo-sit" role="group" aria-label={textoPrivado(`Como está: ${d.nome}`)}>
      {SITUACAO.map(s => (
        <button
          key={s.v}
          type="button"
          className="pill"
          aria-pressed={d.situacao === s.v}
          onClick={() => d.situacao !== s.v && pedir({ situacao: s.v })}
        >
          {s.nome}
        </button>
      ))}
      <button type="button" className="pill" onClick={() => pedir({ apagar: true })}>
        Tirar da lista
      </button>
      {porFazer && (
        <button type="button" className="pill" aria-label={textoPrivado(`Editar ${d.nome}`)} onClick={editar}>
          Editar
        </button>
      )}
    </span>
  )
}

export function AvisoDeViagem({ nome }: { nome: string }) {
  return (
    <small className="desejo-cabe warn">
      <b>Pode estar contando 2 vezes.</b>{' '}
      {textoPrivado(`Parece a viagem “${nome}”, que já está em Viagens planejadas. Se for a mesma, tire uma das duas.`)}
    </small>
  )
}
