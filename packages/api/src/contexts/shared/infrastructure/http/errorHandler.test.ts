import { errorHandler } from '@shared/infrastructure/http/errorHandler.js'
import {
    TableNotFoundError,
    TableNumberAlreadyExistsError,
    TableNotAvailableError,
    TableOccupiedError,
    InvalidTableStatusError,
    RestaurantNotFoundError
} from '@errors/DomainErrors.js'
import type { Request, Response, NextFunction } from 'express'
import { describe, it, expect, vi } from 'vitest'

const handle = (err: unknown) => {
    const json = vi.fn()
    const status = vi.fn().mockReturnValue({ json })
    const res = { status } as unknown as Response
    errorHandler(err, {} as Request, res, vi.fn() as NextFunction)
    return { status, json }
}

describe('errorHandler', () => {
    it('should map TableNotFoundError to 404', () => {
        const { status, json } = handle(new TableNotFoundError())
        expect(status).toHaveBeenCalledWith(404)
        expect(json).toHaveBeenCalledWith({ error: 'TableNotFoundError', message: 'Table not found' })
    })

    it.each([
        ['TableNumberAlreadyExistsError', new TableNumberAlreadyExistsError()],
        ['TableNotAvailableError', new TableNotAvailableError()],
        ['TableOccupiedError', new TableOccupiedError()]
    ])('should map %s to 409', (_name, error) => {
        const { status } = handle(error)
        expect(status).toHaveBeenCalledWith(409)
    })

    it('should map InvalidTableStatusError to 400', () => {
        const { status } = handle(new InvalidTableStatusError())
        expect(status).toHaveBeenCalledWith(400)
    })

    it('should keep RestaurantNotFoundError as 404', () => {
        const { status } = handle(new RestaurantNotFoundError())
        expect(status).toHaveBeenCalledWith(404)
    })

    it('should map a generic Error to 500', () => {
        const { status, json } = handle(new Error('boom'))
        expect(status).toHaveBeenCalledWith(500)
        expect(json).toHaveBeenCalledWith({ error: 'InternalServerError', message: 'Something went wrong' })
    })
})
