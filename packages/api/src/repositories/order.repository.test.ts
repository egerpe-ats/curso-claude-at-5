import { SqliteOrderRepository } from '@repositories/order.repository.js'
import { Database } from '@config/database.js'
import type { Order } from '@models/order.model.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

describe('SqliteOrderRepository (Integration)', () => {
    let db: Database
    let repo: SqliteOrderRepository

    const buildOrder = (id: string, tableId: string | null): Order => ({
        id,
        restaurantId: 'r1',
        tableId,
        clientId: 'c1',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        items: [{ id: `${id}-i1`, dishId: 'd1', quantity: 1, notes: null, status: 'pendiente' }]
    })

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteOrderRepository(db)

        const now = new Date().toISOString()
        await db.run(
            'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ['r1', 'La Trattoria', 'Calle Mayor 10', 'info@trattoria.com', '+34 612345678', 'Carlos', 'García', now, now]
        )
        await db.run(
            'INSERT INTO dishes (id, name, description, price, category, available, restaurant_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ['d1', 'Pizza', null, 10, 'principal', 1, 'r1', now, now]
        )
        await db.run(
            'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            ['t5', 'r1', 5, null, 4, 'ocupada', now, now]
        )

        await repo.create(buildOrder('with-table', 't5'))
        await repo.create(buildOrder('without-table', null))
        await repo.create(buildOrder('missing-table', 'deleted-table'))
    })

    afterAll(async () => {
        await db.close()
    })

    it('should return tableNumber in findById', async () => {
        const order = await repo.findById('with-table')
        expect(order?.tableId).toBe('t5')
        expect(order?.tableNumber).toBe(5)
    })

    it('should return tableNumber in findActiveByRestaurant', async () => {
        const orders = await repo.findActiveByRestaurant('r1')
        const byId = Object.fromEntries(orders.map(o => [o.id, o]))

        expect(byId['with-table']?.tableNumber).toBe(5)
        expect(byId['without-table']?.tableNumber).toBeNull()
    })

    it('should return tableNumber in findByClientId', async () => {
        const orders = await repo.findByClientId('c1')
        const byId = Object.fromEntries(orders.map(o => [o.id, o]))

        expect(byId['with-table']?.tableNumber).toBe(5)
        expect(byId['without-table']?.tableNumber).toBeNull()
    })

    it('should return null tableNumber when the order has no table or the table does not exist', async () => {
        expect((await repo.findById('without-table'))?.tableNumber).toBeNull()
        expect((await repo.findById('missing-table'))?.tableNumber).toBeNull()
    })
})
