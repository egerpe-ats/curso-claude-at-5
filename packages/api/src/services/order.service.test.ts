import { describe, it, expect, beforeEach } from 'vitest'
import { OrderService } from './order.service.js'
import { MockOrderRepository } from '@repositories/mocks/MockOrderRepository.js'
import type { Order } from '@models/order.model.js'
import { OrderNotFoundError, InvalidOrderStatusError } from '@errors/DomainErrors.js'

describe('OrderService.updateItemStatus', () => {
    let repo: MockOrderRepository
    let service: OrderService
    let testOrder: Order

    beforeEach(async () => {
        repo = new MockOrderRepository()
        service = new OrderService(repo)

        testOrder = {
            id: 'order-1',
            restaurantId: 'rest-1',
            tableId: null,
            clientId: null,
            createdAt: new Date(),
            items: [
                { id: 'item-1', dishId: 'dish-1', quantity: 1, notes: null, status: 'pendiente' }
            ]
        }
        await repo.create(testOrder)
    })

    it('should update the status of an item successfully', async () => {
        await service.updateItemStatus('order-1', 'item-1', 'preparando')
        const updatedItem = testOrder.items[0]!
        expect(updatedItem.status).toBe('preparando')
    })

    it('should throw an error if the order does not exist', async () => {
        await expect(service.updateItemStatus('order-bad', 'item-1', 'preparando'))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw an error if the item does not exist inside the order', async () => {
        await expect(service.updateItemStatus('order-1', 'item-bad', 'preparando'))
            .rejects.toThrow(OrderNotFoundError)
    })

    it('should throw DomainError if status is invalid', async () => {
        await expect(service.updateItemStatus('order-1', 'item-1', 'invalid-status'))
            .rejects.toThrow(InvalidOrderStatusError)
    })
})

describe('OrderService.create', () => {
    class RepoWithTableNumber extends MockOrderRepository {
        override async findById(id: string): Promise<Order | null> {
            const order = await super.findById(id)
            return order ? { ...order, tableNumber: 5 } : null
        }
    }

    it('should return the created order as stored, including the table number', async () => {
        const service = new OrderService(new RepoWithTableNumber())

        const order = await service.create({
            restaurantId: 'rest-1',
            tableId: 'table-1',
            clientId: 'client-1',
            items: [{ dishId: 'dish-1', quantity: 2, notes: null }]
        })

        expect(order.tableId).toBe('table-1')
        expect(order.tableNumber).toBe(5)
        expect(order.items).toHaveLength(2)
    })

    it('should keep returning the order when the repository cannot read it back', async () => {
        const repo = new MockOrderRepository()
        repo.findById = async () => null
        const service = new OrderService(repo)

        const order = await service.create({
            restaurantId: 'rest-1',
            tableId: null,
            clientId: null,
            items: [{ dishId: 'dish-1', quantity: 1, notes: null }]
        })

        expect(order.restaurantId).toBe('rest-1')
        expect(order.items).toHaveLength(1)
    })
})
