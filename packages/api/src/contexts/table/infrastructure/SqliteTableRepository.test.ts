import { SqliteTableRepository } from '@table/infrastructure/SqliteTableRepository.js'
import { Database } from '@config/database.js'
import { Table } from '@table/domain/Table.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    const buildTable = (overrides: Partial<Parameters<typeof Table.create>[0]> = {}): Table =>
        Table.create({
            id: 't1',
            restaurantId: 'r1',
            number: 1,
            description: 'Junto a la ventana',
            capacity: 4,
            status: 'libre',
            createdAt: '2026-01-01T10:00:00.000Z',
            updatedAt: '2026-01-01T10:00:00.000Z',
            ...overrides
        })

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteTableRepository(db)

        for (const id of ['r1', 'r2']) {
            await db.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, `Restaurante ${id}`, 'Calle Mayor 10', `${id}@resttek.com`, '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
            )
        }
    })

    afterAll(async () => {
        await db.close()
    })

    it('should save a table and rebuild the entity with findById', async () => {
        await repo.save(buildTable())

        const found = await repo.findById('t1')
        expect(found).toBeInstanceOf(Table)
        expect(found?.id).toBe('t1')
        expect(found?.restaurantId).toBe('r1')
        expect(found?.number).toBe(1)
        expect(found?.description).toBe('Junto a la ventana')
        expect(found?.capacity).toBe(4)
        expect(found?.status).toBe('libre')
        expect(found?.createdAt).toBe('2026-01-01T10:00:00.000Z')
        expect(found?.updatedAt).toBe('2026-01-01T10:00:00.000Z')
    })

    it('should return null for a non-existent table', async () => {
        expect(await repo.findById('non-existent')).toBeNull()
    })

    it('should update an existing table on save', async () => {
        await repo.save(buildTable({
            number: 9,
            description: null,
            capacity: 6,
            status: 'reservada',
            updatedAt: '2026-02-01T10:00:00.000Z'
        }))

        const found = await repo.findById('t1')
        expect(found?.number).toBe(9)
        expect(found?.description).toBeNull()
        expect(found?.capacity).toBe(6)
        expect(found?.status).toBe('reservada')
        expect(found?.createdAt).toBe('2026-01-01T10:00:00.000Z')
        expect(found?.updatedAt).toBe('2026-02-01T10:00:00.000Z')
    })

    it('should find only the tables of a restaurant ordered by number', async () => {
        await repo.save(buildTable({ id: 't2', number: 3 }))
        await repo.save(buildTable({ id: 't3', number: 2 }))
        await repo.save(buildTable({ id: 't4', restaurantId: 'r2', number: 1 }))

        const tables = await repo.findByRestaurant('r1')

        expect(tables.map(t => t.id)).toEqual(['t3', 't2', 't1'])
        expect(tables.map(t => t.number)).toEqual([2, 3, 9])
        expect(tables.every(t => t.restaurantId === 'r1')).toBe(true)
    })

    it('should find a table by restaurant and number or return null', async () => {
        const found = await repo.findByNumber('r1', 3)
        expect(found?.id).toBe('t2')

        expect(await repo.findByNumber('r1', 1)).toBeNull()
        expect(await repo.findByNumber('r2', 1)).not.toBeNull()
    })

    it('should delete a table', async () => {
        await repo.delete('t2')
        expect(await repo.findById('t2')).toBeNull()
    })

    describe('occupyIfFree', () => {
        it('should occupy and return true when the table is free in the database', async () => {
            await repo.save(buildTable({ id: 'o1', number: 20, capacity: 4, status: 'libre' }))
            const table = (await repo.findById('o1'))!
            table.occupy(2)

            const occupied = await repo.occupyIfFree(table)

            expect(occupied).toBe(true)
            const found = await repo.findById('o1')
            expect(found?.status).toBe('ocupada')
            expect(found?.updatedAt).toBe(table.updatedAt)
        })

        it('should return false and change nothing when the table is already occupied', async () => {
            await repo.save(buildTable({ id: 'o2', number: 21, capacity: 4, status: 'libre' }))
            const table = (await repo.findById('o2'))!
            table.occupy(2)
            await db.run("UPDATE tables SET status = 'ocupada', updated_at = '2026-05-05T00:00:00.000Z' WHERE id = ?", ['o2'])

            const occupied = await repo.occupyIfFree(table)

            expect(occupied).toBe(false)
            const found = await repo.findById('o2')
            expect(found?.status).toBe('ocupada')
            expect(found?.updatedAt).toBe('2026-05-05T00:00:00.000Z')
        })

        it('should return false and keep the status when the table is reserved', async () => {
            await repo.save(buildTable({ id: 'o3', number: 22, capacity: 4, status: 'libre' }))
            const table = (await repo.findById('o3'))!
            table.occupy(2)
            await db.run("UPDATE tables SET status = 'reservada' WHERE id = ?", ['o3'])

            expect(await repo.occupyIfFree(table)).toBe(false)
            expect((await repo.findById('o3'))?.status).toBe('reservada')
        })
    })
})
