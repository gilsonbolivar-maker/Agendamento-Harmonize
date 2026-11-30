import { CLINICA } from './config'

const pad = (n: number) => String(n).padStart(2, '0')

/** Data de hoje no fuso da Bahia (UTC−3), no formato AAAA-MM-DD. */
export function hojeISO(): string {
  const deslocamento = parseInt(CLINICA.fuso, 10) * 3600e3
  const d = new Date(Date.now() + deslocamento)
  return d.toISOString().slice(0, 10)
}

export function somaDias(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function diaSemana(iso: string): number {
  return new Date(iso + 'T12:00:00Z').getUTCDay()
}

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function dataBonita(iso: string): string {
  const [ano, mes, dia] = iso.split('-').map(Number)
  const rel = iso === hojeISO() ? 'Hoje, ' : iso === somaDias(hojeISO(), 1) ? 'Amanhã, ' : ''
  const anoTxt = ano !== Number(hojeISO().slice(0, 4)) ? ` de ${ano}` : ''
  return `${rel}${NOMES_DIA[diaSemana(iso)]}, ${dia} de ${NOMES_MES[mes - 1]}${anoTxt}`
}

export function dataCurta(iso: string): string {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

export function diaAtende(iso: string): boolean {
  return CLINICA.diasAtendimento.includes(diaSemana(iso))
}

/** Próximos dias de atendimento a partir de hoje (inclusive), até `quantos` dias. */
export function proximosDiasAtendimento(quantos: number): string[] {
  const dias: string[] = []
  for (let i = 0; dias.length < quantos && i < 60; i++) {
    const iso = somaDias(hojeISO(), i)
    if (diaAtende(iso)) dias.push(iso)
  }
  return dias
}

export function pad2(n: number): string {
  return pad(n)
}
