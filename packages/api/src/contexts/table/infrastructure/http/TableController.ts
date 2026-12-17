import type { Request, Response, NextFunction } from 'express'
import type { Table } from '@table/domain/Table.js'
import type { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import type { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import type { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import type { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import type { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import type { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import type { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'

export const toJSON = (table: Table) => ({
    id: table.id,
    restaurantId: table.restaurantId,
    number: table.number,
    description: table.description,
    capacity: table.capacity,
    status: table.status,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt
})

export class TableController {
    constructor(
        private createTableUseCase: CreateTableUseCase,
        private listTablesUseCase: ListTablesUseCase,
        private getTableUseCase: GetTableUseCase,
        private updateTableUseCase: UpdateTableUseCase,
        private deleteTableUseCase: DeleteTableUseCase,
        private changeTableStatusUseCase: ChangeTableStatusUseCase,
        private occupyTableUseCase: OccupyTableUseCase
    ) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { number, description, capacity, status } = req.body ?? {}
            const table = await this.createTableUseCase.execute({
                restaurantId: req.params['restaurantId'] as string,
                number,
                description,
                capacity,
                status
            })
            res.status(201).json(toJSON(table))
        } catch (error) {
            next(error)
        }
    }

    list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const tables = await this.listTablesUseCase.execute(req.params['restaurantId'] as string)
            res.status(200).json(tables.map(toJSON))
        } catch (error) {
            next(error)
        }
    }

    get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.getTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string
            )
            res.status(200).json(toJSON(table))
        } catch (error) {
            next(error)
        }
    }

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { number, description, capacity, status } = req.body ?? {}
            const table = await this.updateTableUseCase.execute({
                restaurantId: req.params['restaurantId'] as string,
                id: req.params['id'] as string,
                number,
                description,
                capacity,
                status
            })
            res.status(200).json(toJSON(table))
        } catch (error) {
            next(error)
        }
    }

    delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await this.deleteTableUseCase.execute(
                req.params['restaurantId'] as string,
                req.params['id'] as string
            )
            res.status(204).send()
        } catch (error) {
            next(error)
        }
    }

    changeStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.changeTableStatusUseCase.execute({
                restaurantId: req.params['restaurantId'] as string,
                id: req.params['id'] as string,
                status: req.body?.status
            })
            res.status(200).json(toJSON(table))
        } catch (error) {
            next(error)
        }
    }

    listPublic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const tables = await this.listTablesUseCase.execute(req.params['restaurantId'] as string)
            res.status(200).json(tables.map(table => ({
                id: table.id,
                number: table.number,
                description: table.description,
                capacity: table.capacity,
                status: table.status
            })))
        } catch (error) {
            next(error)
        }
    }

    occupy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.occupyTableUseCase.execute({
                restaurantId: req.params['restaurantId'] as string,
                id: req.params['id'] as string,
                people: req.body?.people
            })
            res.status(200).json(toJSON(table))
        } catch (error) {
            next(error)
        }
    }
}
