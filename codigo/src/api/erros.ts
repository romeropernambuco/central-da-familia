// Erro do banco ou da rede em português simples, com o tipo certo pra o app saber o que fazer.

/** A sessão venceu ou foi encerrada: o app volta pra tela de entrar. */
export class ErroSessao extends Error {
  constructor(m = 'Sua sessão acabou. Entre de novo.') {
    super(m)
    this.name = 'ErroSessao'
  }
}
/** A resposta não chegou: a operação pode ter sido gravada. */
export class ErroRede extends Error {
  constructor(m = 'Não foi possível confirmar. Confira antes de tentar de novo.') {
    super(m)
    this.name = 'ErroRede'
  }
}

/** O banco escreve sem acento; o app mostra com acento. */
export const TRADUZ: Record<string, string> = {
  'Codigo errado ou vencido.': 'Código errado ou vencido.',
  'Muitas tentativas. Peca um codigo novo a quem te convidou.':
    'Muitas tentativas. Peça um código novo a quem te convidou.',
  'Entrada da equipe pausada por 1 hora. Tente mais tarde.':
    'Entrada do Assessor da Casa pausada por 1 hora. Tente mais tarde.',
  'Voce ja esta nessa familia.': 'Você já está nessa família.',
  'Esse convite ja foi usado.': 'Esse convite já foi usado.',
  'so o casal convida': 'Só o casal convida.',
  'falta um e-mail valido': 'Falta um e-mail válido de quem você está convidando.',
  'limite de 3 familias por pessoa': 'Cada pessoa cria no máximo 3 famílias.',
  'login da equipe nao cria familia': 'O login do Assessor da Casa não cria família. Entre com o seu e-mail.',
  'o valor tem que ser maior que zero': 'O valor tem que ser maior que zero.',
  // etiquetas de viagem e evento (produto.etiqueta_*, 21/11/2026)
  'etiqueta nao encontrada ou sem permissao': 'Etiqueta não encontrada, ou só o casal vê os totais dela.',
  'so o casal cria e muda etiqueta': 'Só o casal cria e muda etiqueta.',
  'o nome da etiqueta tem que ter de 1 a 60 letras': 'Dê um nome de até 60 letras. Ex.: Europa nov/26.',
  'informe o inicio e o fim juntos, ou nenhum dos dois': 'Informe o início e o fim juntos, ou deixe os 2 em branco.',
  'o fim nao pode ser antes do inicio': 'O fim não pode ser antes do início.',
  'o periodo passou de 1 ano; confira as datas': 'O período passou de 1 ano. Confira as datas.',
  'moeda tem que ter 3 letras, como EUR, USD ou BRL': 'A moeda tem 3 letras, como EUR, USD ou BRL.',
  'pessoas tem que ser de 1 a 50': 'As pessoas vão de 1 a 50.',
  'etiqueta nao encontrada': 'Etiqueta não encontrada. Feche e abra a tela de novo.',
  'a familia ja tem 200 etiquetas; arquive alguma':
    'A família já tem 200 etiquetas. Arquive alguma antes de criar outra.',
  'ja existe uma etiqueta com esse nome': 'Já existe uma etiqueta com esse nome.',
  'dias tem que ser de 1 a 366': 'Os dias vão de 1 a 366.',
  'a etiqueta precisa de datas e de gastos durante a viagem pra simular':
    'Para simular, a etiqueta precisa de datas e de gastos durante a viagem.',
  'lancamento nao encontrado ou sem permissao': 'Gasto não encontrado, ou só o casal marca etiqueta.',
  'cada lancamento aceita ate 3 etiquetas': 'Cada gasto aceita até 3 etiquetas.',
  'o valor na moeda de fora tem que ser maior que zero': 'O valor na moeda de fora tem que ser maior que zero.',
  'informe a moeda de fora, como EUR ou USD': 'Informe a moeda de fora, como EUR ou USD.',
  'cambio invalido': 'Câmbio inválido. Confira o valor na moeda de fora.',
  'so o casal e a equipe da casa veem esta tela': 'Só o casal e os Assessores da Casa veem esta tela.',
  'so o casal e a equipe da casa marcam a casa': 'Só o casal e os Assessores da Casa marcam a casa.',
  'item nao encontrado na lista': 'Esse item não está mais na lista.',
  'prestador nao encontrado': 'Esse serviço não está mais cadastrado.',
  // entrada da equipe pelo link do convite
  'Abra o link do convite que te mandaram e digite os 4 numeros.':
    'Abra o link do convite que te mandaram e digite os 4 números.',
  'abra a sessao antes (login anonimo)':
    'Não foi possível abrir a entrada do Assessor da Casa. Feche e abra o link de novo.',
  'ja existem 5 codigos abertos nesta familia; use um deles ou espere vencer':
    'Já existem 5 códigos abertos nesta família. Use um deles ou espere vencer (24 horas).',
  'muitos convites abertos agora; tente de novo em alguns minutos':
    'Muitos convites abertos agora. Tente de novo em alguns minutos.',
  // convite por e-mail (casal e pessoa)
  'entre com o e-mail do convite': 'Entre com o mesmo e-mail que recebeu o convite.',
  'confirme o seu e-mail com o codigo de 6 numeros antes de entrar na familia':
    'Confirme o seu e-mail: saia, toque em "Primeiro acesso ou esqueci a senha" e abra o link que chegar.',
  'entre com o codigo de 6 numeros enviado pro e-mail do convite':
    'Para entrar na família, saia e entre de novo pelo link de "Primeiro acesso ou esqueci a senha".',
  'esse e-mail ja foi convidado nesta familia':
    'Esse e-mail já foi convidado nesta família. A pessoa só precisa entrar com ele.',
  'a familia ja tem 50 pessoas': 'A família já tem 50 pessoas.',
  'falta o nome (ate 80 letras)': 'Falta o nome (até 80 letras).',
  'papel tem que ser casal, pessoa ou equipe': 'O convite tem que ser para casal, pessoa ou Assessor da Casa.',
  // limite e lançamento
  'so o casal muda o limite': 'Só o casal muda o limite.',
  'o limite tem que ser um valor de zero pra cima': 'O limite tem que ser um valor de zero para cima.',
  'limite nao encontrado': 'Esse limite não existe mais. Feche e abra a tela de novo.',
  'falta a chave do toque': 'Não foi possível marcar o toque. Feche o Anotar e abra de novo.',
  'esse lancamento ja foi gravado (mesma chave)': 'Esse lançamento já foi gravado. Confira em Gastos e entradas.',
  'o valor passou de 1 milhao; confira os numeros': 'O valor passou de 1 milhão. Confira os números.',
  'a data esta fora do calendario do app': 'A data está fora do calendário do app.',
  'precisa entrar no app antes de lancar': 'Entre no app antes de anotar.',
  'sem acesso a esta familia': 'Você não faz parte dessa família.',
  // Esta regra de negócio usa 54000 nas migrações; só esta mensagem é liberada, não o código inteiro.
  'a familia ja tem 30 aplicacoes abertas': 'A família já tem 30 aplicações abertas.',
}

/** Erros do convite por e-mail que a pessoa precisa ler (os outros são só "não tinha convite"). */
export const AVISOS_CONVITE = [
  'entre com o e-mail do convite',
  'confirme o seu e-mail com o codigo de 6 numeros antes de entrar na familia',
  'entre com o codigo de 6 numeros enviado pro e-mail do convite',
]

/** O banco não tem essa função (ou não com esses parâmetros): PostgREST PGRST202 ou Postgres 42883. */
export function funcaoNaoExiste(e: { message?: string; code?: string } | null | undefined): boolean {
  return (
    e?.code === 'PGRST202' ||
    e?.code === '42883' ||
    /could not find the function|function .* does not exist|schema cache/i.test(e?.message || '')
  )
}

// RAISE de validação/permissão usado nas migrações. Outros SQLSTATE só passam pela lista literal TRADUZ.
const CODIGOS_NEGOCIO = new Set(['P0001', '22023', '42501'])
const MARCA_TECNICA =
  /violates|constraint|relation|column|schema|duplicate key|null value|syntax|permission denied|function\s|uuid|jwt|pg_|produto\.|public\.|["“”`]|(?:tabela|table)\s+'[^']+'|Key\s*\(|DETAIL|HINT|CONTEXT/i
const DADO_PRIVADO = /[^\s@]+@[^\s@]+|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i

export function traduzErro(e: { message?: string; code?: string; status?: number } | null | undefined): Error {
  const m = e?.message || ''
  // Normaliza o termo técnico da API antes de buscar o texto de limite.
  const chave = m.replace(/^envelope\b/, 'limite')
  if (Object.prototype.hasOwnProperty.call(TRADUZ, chave)) return new Error(TRADUZ[chave])
  // rede primeiro: Chrome "Failed to fetch", Firefox "NetworkError", Safari e iPhone "Load failed"
  if (
    /Failed to fetch|NetworkError|Load failed|network request failed|fetch failed|network connection was lost|timed? ?out/i.test(
      m,
    )
  )
    return new ErroRede()
  if (
    e?.status === 401 ||
    e?.code === 'PGRST301' ||
    /JWT|not authenticated|session.?(not.?found|missing|expired)|refresh token|invalid claim/i.test(m)
  )
    return new ErroSessao()
  // login por código (Supabase Auth responde em inglês)
  if (/token has expired or is invalid|otp.*(expired|invalid)|invalid.*otp/i.test(m))
    return new Error('Código errado ou vencido. Confira os 6 números ou peça outro código.')
  if (/rate limit|only request this after|too many requests/i.test(m) || e?.status === 429)
    return new Error('Muitos pedidos seguidos. Espere 1 minuto e tente de novo.')
  if (/signups? not allowed|signup is disabled/i.test(m))
    return new Error('A entrada de gente nova está desligada no banco. Fale com quem te convidou.')
  if (/anonymous sign-?ins are disabled/i.test(m))
    return new Error('A entrada do Assessor da Casa ainda não está disponível. Fale com quem cuida do app.')
  if (m.trim() && CODIGOS_NEGOCIO.has(e?.code || '') && !MARCA_TECNICA.test(m) && !DADO_PRIVADO.test(m))
    return new Error(m)
  let id = 2166136261
  for (const c of `${e?.code || ''}:${m}`) id = Math.imul(id ^ c.charCodeAt(0), 16777619)
  return new Error(`Não foi possível concluir. Diagnóstico: ${(id >>> 0).toString(36).padStart(7, '0')}.`)
}

/** Login anônimo (equipe) que não entrou em nenhuma família não é sessão: volta pra tela de entrar, nunca pro "criar família". */
export function sessaoVale(anonimo: boolean, familias: number): boolean {
  return !(anonimo && familias === 0)
}
