import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Order } from '@/types/entities';
import type { OrderStatus } from '@/types/enums';

/** 订单分页/筛选参数。 */
export interface OrderQuery {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
}

/** 下单请求体。 */
export interface CreateOrderPayload {
  productId: number;
  quantity: number;
}

/** 下单。 */
export function createOrder(payload: CreateOrderPayload): Promise<Order> {
  return request<Order>({ url: '/orders', method: 'POST', data: payload });
}

/** 订单列表（会员仅本人，admin 全部）。 */
export function listOrders(params: OrderQuery = {}): Promise<Paginated<Order>> {
  return request<Paginated<Order>>({ url: '/orders', method: 'GET', params });
}

/** 支付订单：pending → paid。 */
export function payOrder(id: number): Promise<Order> {
  return request<Order>({ url: `/orders/${id}/pay`, method: 'POST' });
}

/** 确认完成：paid → completed，并触发结算。 */
export function completeOrder(id: number): Promise<Order> {
  return request<Order>({ url: `/orders/${id}/complete`, method: 'POST' });
}

/** 取消订单：pending → cancelled。 */
export function cancelOrder(id: number): Promise<Order> {
  return request<Order>({ url: `/orders/${id}/cancel`, method: 'POST' });
}

export const orderApi = {
  create: createOrder,
  list: listOrders,
  pay: payOrder,
  complete: completeOrder,
  cancel: cancelOrder,
};
