import { banco } from './supabase'
import { telefoneBrasileiro } from './util'
import type { Procedimento } from './tipos'

const AVISO_MIGRACAO = 'O agendamento online ainda não está disponível. Fale pelo WhatsApp.'

type Falha = { code?: string; message: string }

function mensagemErro(falha: Falha): string {
  if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(falha.code || '')) return AVISO_MIGRACAO
  const conhecida = [
    'Confira os dados da solicitação.',
    'Esse horário ficou indisponível. Escolha outro horário.',
    'Não foi possível enviar a solicitação. Tente novamente mais tarde.',
    'Não foi possível enviar a solicitação. Atualize os horários e tente novamente.',
  ]
  if (conhecida.includes(falha.message)) return falha.message
  return 'Não foi possível concluir. Tente novamente.'
}

export async function listarProcedimentos(): Promise<Procedimento[]> {
  const { data, error } = await banco.rpc('agenda_procedimentos')
  if (error) throw new Error(mensagemErro(error))
  return (data || []) as Procedimento[]
}

export async function listarDias(): Promise<string[]> {
  const { data, error } = await banco.rpc('agenda_dias')
  if (error) throw new Error(mensagemErro(error))
  return ((data || []) as { data: string }[]).map((item) => item.data)
}

export async function listarHorariosLivres(data: string, servicoId: number): Promise<string[]> {
  const { data: horarios, error } = await banco.rpc('agenda_horarios_livres', {
    p_data: data,
    p_servico_id: servicoId,
  })
  if (error) throw new Error(mensagemErro(error))
  const lista = horarios || []
  return lista.map((item: string | { hora: string }) => typeof item === 'string' ? item : item.hora)
}

export type SolicitacaoEntrada = {
  nome: string
  telefone: string
  data: string
  hora: string
  servicoId: number
  observacao: string
  consentimento: boolean
  honeypot: string
}

export async function enviarSolicitacao(s: SolicitacaoEntrada): Promise<void> {
  const telefone = telefoneBrasileiro(s.telefone)
  if (!telefone) throw new Error('Informe um telefone válido com DDD.')
  const { data, error } = await banco.rpc('agenda_solicitar', {
    p_nome: s.nome,
    p_telefone: telefone,
    p_data: s.data,
    p_hora: s.hora,
    p_servico_id: s.servicoId,
    p_observacao: s.observacao || null,
    p_consentimento: s.consentimento,
    p_honeypot: s.honeypot || '',
  })
  if (error) throw new Error(mensagemErro(error))
  if (data === false) throw new Error('Não foi possível enviar a solicitação. Tente novamente.')
}
