import { Database } from '@config/database.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { Table } from '@table/domain/Table.js'

const SELECT_TABLE = 'SELECT id, restaurant_id as restaurantId, number, description, capacity, status, created_at as createdAt, updated_at as updatedAt FROM tables'

export class SqliteTableRepository implements ITableRepository {
    constructor(private db: Database) {}

    async findById(id: string): Promise<Table | null> {
        const row = await this.db.get<any>(`${SELECT_TABLE} WHERE id = ?`, [id])
        if (!row) return null
        return this.mapToDomain(row)
    }

    async findByRestaurant(restaurantId: string): Promise<Table[]> {
        const rows = await this.db.all<any>(`${SELECT_TABLE} WHERE restaurant_id = ? ORDER BY number`, [restaurantId])
        return rows.map(row => this.mapToDomain(row))
    }

    async findByNumber(restaurantId: string, number: number): Promise<Table | null> {
        const row = await this.db.get<any>(`${SELECT_TABLE} WHERE restaurant_id = ? AND number = ?`, [restaurantId, number])
        if (!row) return null
        return this.mapToDomain(row)
    }

    async save(table: Table): Promise<void> {
        const existing = await this.findById(table.id)
        if (existing) {
            await this.db.run(
                'UPDATE tables SET number = ?, description = ?, capacity = ?, status = ?, updated_at = ? WHERE id = ?',
                [table.number, table.description, table.capacity, table.status, table.updatedAt, table.id]
            )
        } else {
            await this.db.run(
                'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [table.id, table.restaurantId, table.number, table.description, table.capacity, table.status, table.createdAt, table.updatedAt]
            )
        }
    }

    async delete(id: string): Promise<void> {
        await this.db.run('DELETE FROM tables WHERE id = ?', [id])
    }

    async occupyIfFree(table: Table): Promise<boolean> {
        const result = await this.db.run(
            "UPDATE tables SET status = 'ocupada', updated_at = ? WHERE id = ? AND status = 'libre'",
            [table.updatedAt, table.id]
        )
        return result.changes === 1
    }

    private mapToDomain(row: any): Table {
        return Table.create({
            id: row.id,
            restaurantId: row.restaurantId,
            number: row.number,
            description: row.description ?? null,
            capacity: row.capacity,
            status: row.status,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt
        })
    }
}
