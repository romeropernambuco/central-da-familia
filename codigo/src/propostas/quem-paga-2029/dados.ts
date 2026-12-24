// DADOS DE EXEMPLO, INVENTADOS E REDONDOS. Nenhum número, nome ou conta daqui é de uma família de verdade.
// Este arquivo é só tabela de dados para o protótipo "Quem paga 2029": nenhuma conta é feita aqui.
import { lerContasFixas, type ContaFixa } from '../../lib/folha2029'
import type { FichaFonte } from '../../lib/fontesDeRenda'

export interface DadosQuemPaga {
  fichas: FichaFonte[]
  contas: ContaFixa[]
  /** gasto do plano por mês, em centavos */
  gastoMes: number
  /** o que já está na conta no dia 1º de janeiro, em centavos */
  caixaInicial: number
}

// Valores das fichas em centavos, como a conta espera.
const FICHAS_DE_EXEMPLO: FichaFonte[] = [
  {
    id: 'aplicacoes',
    tipo: 'aplicacoes',
    nome: 'O que o guardado rende',
    dono: 'Família',
    brutoMes: null,
    limpoMes: 1_200_000,
    certa: true,
    dia: 5,
    meses: null,
    ate: null,
    estimativa: true,
    falta: [],
  },
  {
    id: 'aluguel:praia',
    tipo: 'aluguel',
    nome: 'Aluguel do apartamento da praia',
    dono: 'Ana',
    brutoMes: 500_000,
    limpoMes: 400_000,
    certa: true,
    dia: 10,
    meses: null,
    ate: null,
    estimativa: true,
    falta: [],
  },
  {
    id: 'aluguel:sala',
    tipo: 'aluguel',
    nome: 'Aluguel da sala comercial',
    dono: 'Bruno',
    brutoMes: 400_000,
    limpoMes: 300_000,
    certa: true,
    dia: 15,
    meses: null,
    // o contrato de exemplo acaba em agosto: de setembro em diante esta renda some da conta
    ate: '2029-08',
    estimativa: true,
    falta: [],
  },
  {
    id: 'academia:centro',
    tipo: 'empresa',
    nome: 'Academia do Centro',
    dono: 'Bruno',
    brutoMes: null,
    limpoMes: 600_000,
    certa: true,
    dia: 20,
    meses: null,
    ate: null,
    estimativa: true,
    falta: [],
  },
  {
    id: 'energia-solar',
    tipo: 'energia_solar',
    nome: 'Energia solar',
    dono: null,
    brutoMes: null,
    limpoMes: null,
    certa: false,
    dia: null,
    meses: null,
    ate: null,
    estimativa: true,
    falta: ['de quem é', 'quanto entra limpo por mês', 'em que dia cai na conta'],
  },
  {
    id: 'emprestado:amigo',
    tipo: 'emprestado',
    nome: 'Dinheiro emprestado a um amigo',
    dono: 'Ana',
    brutoMes: null,
    limpoMes: 200_000,
    certa: false,
    dia: null,
    meses: null,
    ate: null,
    estimativa: false,
    falta: ['em que dia cai na conta'],
  },
]

// Contas fixas como a família gravaria (valor em reais): a leitura de verdade (lerContasFixas) é quem valida.
const CONTAS_DE_EXEMPLO = lerContasFixas([
  { id: 'escola', nome: 'Escola das crianças', valor: 6000, dia: 5 },
  { id: 'saude', nome: 'Plano de saúde', valor: 4000, dia: 10 },
  { id: 'casa', nome: 'Salário de quem ajuda na casa', valor: 3000, dia: 5 },
  { id: 'condominio', nome: 'Condomínio', valor: 2000, dia: 8 },
  // sem dia de propósito: a tela tem que mostrar "falta informar"
  { id: 'luz', nome: 'Luz e internet', valor: 1000 },
])

export const DADOS_DE_EXEMPLO: DadosQuemPaga = {
  fichas: FICHAS_DE_EXEMPLO,
  contas: CONTAS_DE_EXEMPLO,
  gastoMes: 2_400_000,
  caixaInicial: 0,
}
