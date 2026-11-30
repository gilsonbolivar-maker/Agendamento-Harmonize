export const digitos = (valor: string) => valor.replace(/\D/g, '')

export function telefoneMascara(valor: string): string {
  const d = digitos(valor).slice(0, 11)
  if (d.length < 3) return d.length ? '(' + d : ''
  const corte = d.length === 11 ? 7 : 6
  return '(' + d.slice(0, 2) + ') ' + d.slice(2, corte) + (d.length > corte ? '-' + d.slice(corte) : '')
}

/** Normaliza telefone BR (com ou sem +55) e valida DDD + fixo/móvel. */
export function telefoneBrasileiro(valor: string): string | null {
  if (!/^\+?[0-9() .-]{10,24}$/.test(valor.trim())) return null
  let d = digitos(valor)
  if ([12, 13].includes(d.length) && d.startsWith('55')) d = d.slice(2)
  else if (valor.trim().startsWith('+')) return null
  return /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])([2-5][0-9]{7}|9[0-9]{8})$/.test(d)
    ? d
    : null
}

export function telefoneValido(valor: string): boolean {
  return telefoneBrasileiro(valor) !== null
}

export function linkWhatsApp(numero: string, texto: string): string {
  const d = digitos(numero)
  const comPais = d.startsWith('55') ? d : '55' + d
  return `https://wa.me/${comPais}?text=${encodeURIComponent(texto)}`
}
