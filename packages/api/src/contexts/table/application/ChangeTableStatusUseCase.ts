import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNotFoundError } from '@errors/DomainErrors.js'

export interface ChangeTableStatusDTO {
    restaurantId: string
    id: string
    status: string
}

export class ChangeTableStatusUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(dto: ChangeTableStatusDTO): Promise<Table> {
        const table = await this.tableRepo.findById(dto.id)
        if (!table || table.restaurantId !== dto.restaurantId) {
            throw new TableNotFoundError()
        }

        table.changeStatus(dto.status)

        await this.tableRepo.save(table)
        return table
    }
}
