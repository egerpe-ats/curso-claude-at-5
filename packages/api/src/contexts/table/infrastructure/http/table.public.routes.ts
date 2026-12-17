import { Router } from 'express'
import { tableController } from '@table/infrastructure/http/dependencies.js'

const router = Router({ mergeParams: true })

router.get('/', tableController.listPublic)

export default router
