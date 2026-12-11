import { Router } from 'express'
import { parse } from '../errors'
import { orderRequestSchema } from '../schemas'
import { createOrder, listOrders } from '../services/orders'
import { requireUser } from '../session'

export const ordersRouter = Router()

ordersRouter.get('/', requireUser, async (req, res) => {
  res.json({ orders: await listOrders(req.user!.id) })
})

ordersRouter.post('/', async (req, res) => {
  const order = await createOrder(parse(orderRequestSchema, req.body), req.user?.id)
  res.status(201).json(order)
})
