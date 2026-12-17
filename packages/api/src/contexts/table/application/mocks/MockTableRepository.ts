import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { Table } from '@table/domain/Table.js'

export class MockTableRepository implements ITableRepository {
    private tables: Map<string, Table> = new Map()
    private occupyShouldFail = false

    // Simula una carrera: la próxima llamada a occupyIfFree devuelve false.
    failNextOccupy(): void {
        this.occupyShouldFail = true
    }

    async findById(id: string): Promise<Table | null> {
        const table = this.tables.get(id)
        return table ? this.clone(table) : null
    }

    async findByRestaurant(restaurantId: string): Promise<Table[]> {
        return Array.from(this.tables.values())
            .filter(table => table.restaurantId === restaurantId)
            .sort((a, b) => a.number - b.number)
            .map(table => this.clone(table))
    }

    async findByNumber(restaurantId: string, number: number): Promise<Table | null> {
        for (const table of this.tables.values()) {
            if (table.restaurantId === restaurantId && table.number === number) {
                return this.clone(table)
            }
        }
        return null
    }

    async save(table: Table): Promise<void> {
        this.tables.set(table.id, this.clone(table))
    }

    async delete(id: string): Promise<void> {
        this.tables.delete(id)
    }

    async occupyIfFree(table: Table): Promise<boolean> {
        if (this.occupyShouldFail) {
            this.occupyShouldFail = false
            return false
        }
        const stored = this.tables.get(table.id)
        if (!stored || stored.status !== 'libre') return false
        this.tables.set(table.id, this.clone(table))
        return true
    }

    // Devuelve copias para imitar un repositorio real, que reconstruye la entidad en cada lectura.
    private clone(table: Table): Table {
        return Table.create({
            id: table.id,
            restaurantId: table.restaurantId,
            number: table.number,
            description: table.description,
            capacity: table.capacity,
            status: table.status,
            createdAt: table.createdAt,
            updatedAt: table.updatedAt
        })
    }
}
