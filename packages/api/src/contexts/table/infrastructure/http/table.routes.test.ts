import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../../../../app.js'
import { dbConfig } from '@config/database.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'

const RESTAURANT_ID = 'tables-r1'
const OTHER_RESTAURANT_ID = 'tables-r2'

const tokenFor = (role: string) =>
    jwt.sign({ id: `user-${role}`, role, restaurantId: RESTAURANT_ID }, JWT_SECRET, { expiresIn: '1h' })

const auth = (role: string) => ({ Authorization: `Bearer ${tokenFor(role)}` })

const base = `/api/v1/restaurants/${RESTAURANT_ID}/tables`

describe('Table routes (HTTP)', () => {
    beforeAll(async () => {
        await dbConfig.initialize()
        for (const id of [RESTAURANT_ID, OTHER_RESTAURANT_ID]) {
            await dbConfig.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, `Restaurante ${id}`, 'Calle Mayor 10', `${id}@resttek.com`, '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
            )
        }
    })

    afterAll(async () => {
        await dbConfig.close()
    })

    describe('management endpoints', () => {
        let tableId: string

        it('should return 401 without token', async () => {
            const res = await request(app).get(base)
            expect(res.status).toBe(401)
        })

        it('should return 403 when a cliente creates a table', async () => {
            const res = await request(app).post(base).set(auth('cliente')).send({ number: 1, capacity: 4 })
            expect(res.status).toBe(403)
        })

        it('should create a table as admin and return the contract body', async () => {
            const res = await request(app)
                .post(base)
                .set(auth('admin'))
                .send({ number: 3, description: 'Terraza', capacity: 4 })

            expect(res.status).toBe(201)
            expect(res.body).toEqual({
                id: expect.any(String),
                restaurantId: RESTAURANT_ID,
                number: 3,
                description: 'Terraza',
                capacity: 4,
                status: 'libre',
                createdAt: expect.any(String),
                updatedAt: expect.any(String)
            })
            tableId = res.body.id
        })

        it('should create a table as manager with an explicit status', async () => {
            const res = await request(app)
                .post(base)
                .set(auth('manager'))
                .send({ number: 1, capacity: 2, status: 'reservada' })

            expect(res.status).toBe(201)
            expect(res.body.status).toBe('reservada')
            expect(res.body.description).toBeNull()
        })

        it('should return 403 when a camarero creates a table', async () => {
            const res = await request(app).post(base).set(auth('camarero')).send({ number: 9, capacity: 4 })
            expect(res.status).toBe(403)
        })

        it('should return 409 for a duplicated number', async () => {
            const res = await request(app).post(base).set(auth('admin')).send({ number: 3, capacity: 2 })

            expect(res.status).toBe(409)
            expect(res.body.error).toBe('TableNumberAlreadyExistsError')
        })

        it('should return 400 for an invalid capacity or number', async () => {
            const capacity = await request(app).post(base).set(auth('admin')).send({ number: 20, capacity: 0 })
            expect(capacity.status).toBe(400)
            expect(capacity.body.error).toBe('InvalidTableCapacityError')

            const number = await request(app).post(base).set(auth('admin')).send({ number: 0, capacity: 2 })
            expect(number.status).toBe(400)
            expect(number.body.error).toBe('InvalidTableNumberError')

            const status = await request(app).post(base).set(auth('admin')).send({ number: 21, capacity: 2, status: 'cerrada' })
            expect(status.status).toBe(400)
            expect(status.body.error).toBe('InvalidTableStatusError')
        })

        it('should list the tables ordered by number', async () => {
            const res = await request(app).get(base).set(auth('camarero'))

            expect(res.status).toBe(200)
            expect(res.body.map((t: { number: number }) => t.number)).toEqual([1, 3])
        })

        it('should get a table by id', async () => {
            const res = await request(app).get(`${base}/${tableId}`).set(auth('manager'))

            expect(res.status).toBe(200)
            expect(res.body.id).toBe(tableId)
            expect(res.body.number).toBe(3)
        })

        it('should return 404 for a table of another restaurant or a missing one', async () => {
            await dbConfig.run(
                "INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES ('other-table', ?, 1, NULL, 2, 'libre', ?, ?)",
                [OTHER_RESTAURANT_ID, new Date().toISOString(), new Date().toISOString()]
            )

            const other = await request(app).get(`${base}/other-table`).set(auth('admin'))
            expect(other.status).toBe(404)
            expect(other.body.error).toBe('TableNotFoundError')

            const missing = await request(app).get(`${base}/missing`).set(auth('admin'))
            expect(missing.status).toBe(404)
        })

        it('should update a table with PUT', async () => {
            const res = await request(app)
                .put(`${base}/${tableId}`)
                .set(auth('admin'))
                .send({ number: 3, description: 'Barra', capacity: 6, status: 'libre' })

            expect(res.status).toBe(200)
            expect(res.body.description).toBe('Barra')
            expect(res.body.capacity).toBe(6)
        })

        it('should return 409 when PUT uses the number of another table', async () => {
            const res = await request(app)
                .put(`${base}/${tableId}`)
                .set(auth('admin'))
                .send({ number: 1, description: null, capacity: 6, status: 'libre' })

            expect(res.status).toBe(409)
        })

        it('should let a camarero change the status with PATCH', async () => {
            const res = await request(app)
                .patch(`${base}/${tableId}/status`)
                .set(auth('camarero'))
                .send({ status: 'reservada' })

            expect(res.status).toBe(200)
            expect(res.body.status).toBe('reservada')
        })

        it('should return 400 for an invalid status in PATCH', async () => {
            const res = await request(app)
                .patch(`${base}/${tableId}/status`)
                .set(auth('camarero'))
                .send({ status: 'cerrada' })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('InvalidTableStatusError')
        })

        it('should return 403 to a cocinero on list, get and status change', async () => {
            const list = await request(app).get(base).set(auth('cocinero'))
            const get = await request(app).get(`${base}/${tableId}`).set(auth('cocinero'))
            const patch = await request(app).patch(`${base}/${tableId}/status`).set(auth('cocinero')).send({ status: 'libre' })

            expect(list.status).toBe(403)
            expect(get.status).toBe(403)
            expect(patch.status).toBe(403)
        })

        it('should return 403 when a camarero deletes a table', async () => {
            const res = await request(app).delete(`${base}/${tableId}`).set(auth('camarero'))
            expect(res.status).toBe(403)
        })

        it('should return 409 when deleting an occupied table', async () => {
            await request(app).patch(`${base}/${tableId}/status`).set(auth('admin')).send({ status: 'ocupada' })

            const res = await request(app).delete(`${base}/${tableId}`).set(auth('manager'))

            expect(res.status).toBe(409)
            expect(res.body.error).toBe('TableOccupiedError')
        })

        it('should delete a table as manager and return 204', async () => {
            await request(app).patch(`${base}/${tableId}/status`).set(auth('admin')).send({ status: 'libre' })

            const res = await request(app).delete(`${base}/${tableId}`).set(auth('manager'))

            expect(res.status).toBe(204)
            expect(res.text).toBe('')

            const after = await request(app).get(`${base}/${tableId}`).set(auth('admin'))
            expect(after.status).toBe(404)
        })
    })

    describe('public listing and occupation', () => {
        const PUBLIC_RESTAURANT_ID = 'tables-public'
        const publicBase = `/api/v1/public/restaurants/${PUBLIC_RESTAURANT_ID}/tables`
        const occupyBase = `/api/v1/restaurants/${PUBLIC_RESTAURANT_ID}/tables`

        const insertTable = (id: string, number: number, capacity: number, status = 'libre') =>
            dbConfig.run(
                'INSERT INTO tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [id, PUBLIC_RESTAURANT_ID, number, number === 2 ? 'Junto a la ventana' : null, capacity, status, new Date().toISOString(), new Date().toISOString()]
            )

        beforeAll(async () => {
            await dbConfig.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [PUBLIC_RESTAURANT_ID, 'Restaurante público', 'Calle Mayor 10', 'public@resttek.com', '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
            )
            await insertTable('pub-t3', 3, 6, 'reservada')
            await insertTable('pub-t1', 1, 4)
            await insertTable('pub-t2', 2, 2)
            await insertTable('pub-t4', 4, 4)
        })

        it('should list the tables publicly without token, ordered by number and without internal fields', async () => {
            const res = await request(app).get(publicBase)

            expect(res.status).toBe(200)
            expect(res.body.map((t: { number: number }) => t.number)).toEqual([1, 2, 3, 4])
            expect(res.body[1]).toEqual({
                id: 'pub-t2',
                number: 2,
                description: 'Junto a la ventana',
                capacity: 2,
                status: 'libre'
            })
            expect(res.body[2].status).toBe('reservada')
        })

        it('should return an empty list for a restaurant without tables', async () => {
            const res = await request(app).get('/api/v1/public/restaurants/no-tables/tables')

            expect(res.status).toBe(200)
            expect(res.body).toEqual([])
        })

        it('should let a cliente occupy a free table', async () => {
            const res = await request(app)
                .post(`${occupyBase}/pub-t1/occupy`)
                .set(auth('cliente'))
                .send({ people: 2 })

            expect(res.status).toBe(200)
            expect(res.body.id).toBe('pub-t1')
            expect(res.body.status).toBe('ocupada')

            const listing = await request(app).get(publicBase)
            expect(listing.body[0].status).toBe('ocupada')
        })

        it('should return 409 on a second occupation of the same table', async () => {
            const res = await request(app)
                .post(`${occupyBase}/pub-t1/occupy`)
                .set(auth('cliente'))
                .send({ people: 2 })

            expect(res.status).toBe(409)
            expect(res.body.error).toBe('TableNotAvailableError')
        })

        it('should return 409 when the table is reserved', async () => {
            const res = await request(app)
                .post(`${occupyBase}/pub-t3/occupy`)
                .set(auth('cliente'))
                .send({ people: 2 })

            expect(res.status).toBe(409)
        })

        it('should return 400 when people exceed the capacity and keep the table free', async () => {
            const res = await request(app)
                .post(`${occupyBase}/pub-t2/occupy`)
                .set(auth('cliente'))
                .send({ people: 3 })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('TableCapacityExceededError')

            const listing = await request(app).get(publicBase)
            expect(listing.body[1].status).toBe('libre')
        })

        it('should return 400 for an invalid number of people', async () => {
            const res = await request(app)
                .post(`${occupyBase}/pub-t4/occupy`)
                .set(auth('cliente'))
                .send({ people: 0 })

            expect(res.status).toBe(400)
            expect(res.body.error).toBe('InvalidPeopleCountError')
        })

        it('should return 404 when the table does not exist', async () => {
            const res = await request(app)
                .post(`${occupyBase}/missing/occupy`)
                .set(auth('cliente'))
                .send({ people: 2 })

            expect(res.status).toBe(404)
        })

        it('should return 401 without token and 403 for employees', async () => {
            const anonymous = await request(app).post(`${occupyBase}/pub-t4/occupy`).send({ people: 2 })
            expect(anonymous.status).toBe(401)

            const camarero = await request(app)
                .post(`${occupyBase}/pub-t4/occupy`)
                .set(auth('camarero'))
                .send({ people: 2 })
            expect(camarero.status).toBe(403)
        })
    })
})
