// A terceira parte do Ensaio de 2029: o mês de ensaio (convite, marcado, em andamento e encerrado).
import { useState } from 'react'
import { mesCurto, mesLongo } from '../lib/formato'
import { Botao, Din } from './base'
import type { EnsaioAberto } from './useEnsaio2029'

/** "12,5%", sempre sem sinal: a frase diz se é a mais ou a menos. */
export const pct = (n: number) => `${Math.abs(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const mesAno = (m: string) => `${mesLongo(m)} de ${m.slice(0, 4)}`
const proximo = (m: string) => {
  const [a, mm] = m.split('-').map(Number)
  return mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, '0')}`
}

export function MesDeEnsaio({ e }: { e: EnsaioAberto }) {
  const [outro, setOutro] = useState(false)
  const s = e.situacao
  const convite = s.estado === 'sem_ensaio' || outro
  return (
    <div className="ensaio-parte" data-parte="mes">
      <h3>Mês de ensaio</h3>
      {convite ? (
        <Convite e={e} aoMarcar={() => setOutro(false)} />
      ) : s.estado === 'marcado' ? (
        <>
          <p>
            <b>Ensaio marcado para {mesAno(s.mes)}.</b>{' '}
            {s.faltamDias === 1 ? 'Falta 1 dia' : `Faltam ${s.faltamDias} dias`}. O combinado é gastar até{' '}
            <Din v={s.salario / 100} /> no mês.
          </p>
          <Botao onClick={() => void e.desmarcar()}>Desmarcar</Botao>
        </>
      ) : s.estado === 'sem_leitura' ? (
        <>
          <p className="ensaio-aviso">Não deu para conferir os gastos de {mesAno(s.mes)} agora.</p>
          <Botao onClick={e.repetir}>Tentar de novo</Botao>
        </>
      ) : s.estado === 'andamento' ? (
        <>
          <p className="sub">
            Ensaio de {mesAno(s.mes)}: viver com <Din v={s.salario / 100} />, o salário de 2029 a preços de hoje.
          </p>
          {s.semLancamentos ? (
            <p>Nenhum gasto anotado ainda neste mês.</p>
          ) : (
            <p className="ensaio-numero">
              Já gastaram <Din v={s.gasto / 100} /> ({pct(s.gastoPct)}).
            </p>
          )}
          <span className="ensaio-barra" role="img" aria-label={`Já saiu ${pct(s.gastoPct)} do salário de 2029`}>
            <i className={s.resta < 0 ? 'acima' : ''} style={{ width: `${Math.min(100, Math.max(0, s.gastoPct))}%` }} />
          </span>
          {s.resta < 0 ? (
            <p className="ensaio-piora">
              Já passou <Din v={-s.resta / 100} /> ({pct(s.restaPct)}) do salário de 2029.
            </p>
          ) : (
            <p>
              Restam <Din v={s.resta / 100} /> ({pct(s.restaPct)}). Dá <Din v={s.porDia / 100} /> por dia até o fim do
              mês ({s.diasRestantes === 1 ? '1 dia' : `${s.diasRestantes} dias`}).
            </p>
          )}
          {s.fecha !== null && (
            <p>
              Nesse ritmo, o mês fecha em <Din v={s.fecha / 100} /> ({pct(s.fechaPct!)} do salário).
            </p>
          )}
          <Botao onClick={() => void e.desmarcar()}>Desmarcar</Botao>
        </>
      ) : s.estado === 'encerrado_sem_dados' ? (
        <>
          <p className="ensaio-aviso">Não dá para dizer se passou: nenhum gasto foi anotado em {mesAno(s.mes)}.</p>
          <Botao onClick={() => setOutro(true)}>Ensaiar outro mês</Botao>
        </>
      ) : s.estado === 'encerrado' ? (
        <>
          <p className="sub">
            Ensaio de {mesAno(s.mes)}: o combinado era <Din v={s.salario / 100} /> e saíram <Din v={s.gasto / 100} />.
          </p>
          <p className={`ensaio-numero ${s.passou ? 'ensaio-melhora' : 'ensaio-piora'}`}>
            {s.passou ? 'Passou! Sobraram' : 'Não passou desta vez. Faltaram'} <Din v={s.diferenca / 100} /> (
            {pct(s.pct)}).
          </p>
          {s.poucosDados && <p className="ensaio-aviso">Poucos dias têm gasto anotado. Pode faltar coisa.</p>}
          <Botao onClick={() => setOutro(true)}>Ensaiar outro mês</Botao>
        </>
      ) : null}
      <small>
        É só um teste: não muda limite nem move dinheiro. Só conta o que foi anotado. A conta não inclui a margem de
        segurança: passar no ensaio não quer dizer que 2029 fecha.
      </small>
    </div>
  )
}

function Convite({ e, aoMarcar }: { e: EnsaioAberto; aoMarcar: () => void }) {
  const meses: string[] = [e.mesHoje]
  while (meses.length < 7) meses.push(proximo(meses[meses.length - 1]))
  const [mes, setMes] = useState(proximo(e.mesHoje))
  const salario = e.salarioEm(mes)
  const vencem = e.contas.filter(c => c.mes === Number(mes.slice(5, 7))).map(c => c.nome)
  if (e.salarioEm(e.mesHoje) === null)
    return <p className="ensaio-aviso">Confira os números do Rumo a 2029 antes de marcar um ensaio.</p>
  return (
    <>
      <p>
        Que tal viver um mês com o salário de 2029?{' '}
        {salario !== null && (
          <>
            Em {mesCurto(mes)} ele seria de{' '}
            <b>
              <Din v={salario / 100} />
            </b>{' '}
            por mês.
          </>
        )}
      </p>
      <div className="ensaio-campos">
        <label className="campo">
          <span>Qual mês?</span>
          <select className="inp" value={mes} aria-label="Mês do ensaio" onChange={ev => setMes(ev.target.value)}>
            {meses.map(m => (
              <option key={m} value={m}>
                {mesAno(m)}
              </option>
            ))}
          </select>
        </label>
        <Botao
          variante="primario"
          disabled={salario === null || !e.ensaioLido}
          onClick={() => void e.marcar(mes).then(ok => ok && aoMarcar())}
        >
          Marcar o ensaio
        </Botao>
      </div>
      {vencem.length > 0 && (
        <p className="ensaio-aviso">Neste mês vence {vencem.join(', ')}: o ensaio fica mais difícil.</p>
      )}
      <p className="sub">
        O salário de 2029 é o que o guardado rende mais os aluguéis, trazido de 2029 para o preço desse mês.
      </p>
    </>
  )
}
