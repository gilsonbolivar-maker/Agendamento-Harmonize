export type Procedimento = {
  id: number
  nome: string
  area: string | null
  duracao_min: number
}

export type Passo = 'procedimento' | 'data' | 'horario' | 'formulario' | 'concluido'
