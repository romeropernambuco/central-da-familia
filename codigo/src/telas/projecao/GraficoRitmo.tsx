import { Din } from '../../componentes/base'
import { useOculto } from '../../app/useOculto'
import type { PontoRitmo } from '../../lib/projecaoRitmo'

/**
 * Valor que pode ser negativo: "−R$ 1.000" (nunca "passou R$"). Com o olho fechado, nem o sinal aparece.
 */
export function DinSinal({ v, tam, className }: { v: number; tam?: 'hero' | 'big' | 'mid'; className?: string }) {
  const oculto = useOculto()
  if (oculto || v >= 0) return <Din v={Math.abs(v)} tam={tam} className={className} />
  return (
    <span className={`din-sinal ${tam || ''} ${className || ''}`}>
      −<Din v={-v} tam={tam} />
    </span>
  )
}

const LARGURA = 600
const ALTURA = 180
const MARGEM = 8

/** "dez/2026" → "dez/26" */
const curto = (rotulo: string) => rotulo.replace(/\/20(\d\d)$/, '/$1')

/**
 * Duas linhas, sem números: o plano do início (tracejada, apagada) e "nesse ritmo" (forte).
 * Só os dezembros têm rótulo. Com o olho fechado o gráfico some: a forma da linha também conta a história.
 */
export function GraficoRitmo({ pontos, ate }: { pontos: PontoRitmo[]; ate: number }) {
  const oculto = useOculto()
  const serie = pontos.filter(p => p.ordem <= ate)
  if (serie.length < 2) return null
  if (oculto)
    return (
      <section className="card projecao-grafico" aria-label="Gráfico escondido">
        <p className="sub">Gráfico escondido com o olho fechado.</p>
      </section>
    )
  const valores = serie.flatMap(p => (p.base === null ? [p.projetado] : [p.projetado, p.base]))
  const minimo = Math.min(0, ...valores)
  const maximo = Math.max(...valores, minimo + 1)
  const x = (i: number) => MARGEM + (i / (serie.length - 1)) * (LARGURA - 2 * MARGEM)
  const y = (v: number) => MARGEM + (1 - (v - minimo) / (maximo - minimo)) * (ALTURA - 2 * MARGEM)
  const caminho = (valor: (p: PontoRitmo) => number | null) =>
    serie
      .map((p, i) => [i, valor(p)] as const)
      .filter(([, v]) => v !== null)
      .map(([i, v], n) => `${n ? 'L' : 'M'}${x(i).toFixed(1)},${y(v!).toFixed(1)}`)
      .join(' ')
  const primeiro = serie[0].rotulo
  const ultimo = serie[serie.length - 1].rotulo
  return (
    <section className="card projecao-grafico" aria-labelledby="projecaoGrafico">
      <h2 id="projecaoGrafico" className="projecao-h">
        De {curto(primeiro)} a {curto(ultimo)}
      </h2>
      <div className="projecao-legenda" aria-hidden="true">
        <span className="base">Planejado no início</span>
        <span className="ritmo">Nesse ritmo</span>
      </div>
      <div className="projecao-svg">
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Planejado no início e nesse ritmo, de ${primeiro} a ${ultimo}`}
        >
          {minimo < 0 && (
            <line className="zero" x1={0} x2={LARGURA} y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />
          )}
          <path className="base" d={caminho(p => p.base)} vectorEffect="non-scaling-stroke" />
          <path className="ritmo" d={caminho(p => p.projetado)} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="projecao-eixo" aria-hidden="true">
          {serie.map((p, i) =>
            p.rotulo.startsWith('dez/') ? (
              <span key={p.ordem} style={{ left: `${(x(i) / LARGURA) * 100}%` }}>
                {curto(p.rotulo)}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </section>
  )
}
