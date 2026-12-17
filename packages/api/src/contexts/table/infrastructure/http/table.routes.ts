import { Router } from 'express'
import { tableController } from '@table/infrastructure/http/dependencies.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const router = Router({ mergeParams: true })

router.get('/', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.list)
router.get('/:id', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.get)
router.post('/', authenticate, authorize(['admin', 'manager']), tableController.create)
router.put('/:id', authenticate, authorize(['admin', 'manager']), tableController.update)
router.delete('/:id', authenticate, authorize(['admin', 'manager']), tableController.delete)
router.post('/:id/occupy', authenticate, authorize(['cliente']), tableController.occupy)
router.patch('/:id/status', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.changeStatus)

export default router
