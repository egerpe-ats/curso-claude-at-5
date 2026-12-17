import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNotFoundError, TableOccupiedError } from '@errors/DomainErrors.js'

export class DeleteTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(restaurantId: string, id: string): Promise<void> {
        const table = await this.tableRepo.findById(id)
        if (!table || table.restaurantId !== restaurantId) {
            throw new TableNotFoundError()
        }
        if (table.isOccupied()) {
            throw new TableOccupiedError()
        }
        await this.tableRepo.delete(id)
    }
}
