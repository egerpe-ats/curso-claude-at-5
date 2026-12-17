import type { Table } from '@table/domain/Table.js'

export interface ITableRepository {
    findById(id: string): Promise<Table | null>
    findByRestaurant(restaurantId: string): Promise<Table[]>
    findByNumber(restaurantId: string, number: number): Promise<Table | null>
    save(table: Table): Promise<void>
    delete(id: string): Promise<void>
    /** Guarda la mesa como ocupada solo si en BD sigue libre (atómico). Devuelve false si ya no lo estaba. */
    occupyIfFree(table: Table): Promise<boolean>
}
