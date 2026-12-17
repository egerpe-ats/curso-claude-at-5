export type TableStatus = 'libre' | 'ocupada' | 'reservada'

// Mesa tal y como la devuelve el listado público (sin restaurantId ni fechas)
export interface PublicTable {
  id: string
  number: number
  description: string | null
  capacity: number
  status: TableStatus
}

export interface Table extends PublicTable {
  restaurantId: string
  createdAt: string
  updatedAt: string
}
