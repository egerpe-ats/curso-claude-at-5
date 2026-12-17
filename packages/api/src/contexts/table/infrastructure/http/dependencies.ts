import { dbConfig } from '@config/database.js'
import { SqliteTableRepository } from '@table/infrastructure/SqliteTableRepository.js'
import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'
import { TableController } from '@table/infrastructure/http/TableController.js'

const tableRepository = new SqliteTableRepository(dbConfig)
const createTableUseCase = new CreateTableUseCase(tableRepository)
const listTablesUseCase = new ListTablesUseCase(tableRepository)
const getTableUseCase = new GetTableUseCase(tableRepository)
const updateTableUseCase = new UpdateTableUseCase(tableRepository)
const deleteTableUseCase = new DeleteTableUseCase(tableRepository)
const changeTableStatusUseCase = new ChangeTableStatusUseCase(tableRepository)
const occupyTableUseCase = new OccupyTableUseCase(tableRepository)

export const tableController = new TableController(
    createTableUseCase,
    listTablesUseCase,
    getTableUseCase,
    updateTableUseCase,
    deleteTableUseCase,
    changeTableStatusUseCase,
    occupyTableUseCase
)
