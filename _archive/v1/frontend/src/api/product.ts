import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Product, ProductSalesStats } from '@/types/entities';
import type { ProductCategory, ProductStatus } from '@/types/enums';

/** 商品分页/筛选参数。 */
export interface ProductQuery {
  page?: number;
  pageSize?: number;
  category?: ProductCategory;
  status?: ProductStatus;
}

/** 创建商品请求体。 */
export interface CreateProductPayload {
  name: string;
  category: ProductCategory;
  price: string;
  costPrice: string;
  pv: number;
  status?: ProductStatus;
  coverImage?: string;
  images?: string[];
  description?: string;
  sort?: number;
  isCommissionEnabled?: boolean;
  purchaseLimit?: number;
}

/** 更新商品请求体（全字段可选）。 */
export type UpdateProductPayload = Partial<CreateProductPayload>;

/** 批量上下架请求体。 */
export interface BatchProductStatusPayload {
  ids: number[];
  status: ProductStatus;
}

/** 查询商品列表。 */
export function listProducts(params: ProductQuery = {}): Promise<Paginated<Product>> {
  return request<Paginated<Product>>({ url: '/products', method: 'GET', params });
}

/** 创建商品（admin）。 */
export function createProduct(payload: CreateProductPayload): Promise<Product> {
  return request<Product>({ url: '/products', method: 'POST', data: payload });
}

/** 更新商品（admin）。 */
export function updateProduct(id: number, payload: UpdateProductPayload): Promise<Product> {
  return request<Product>({ url: `/products/${id}`, method: 'PATCH', data: payload });
}

/** 删除商品（admin）。 */
export function removeProduct(id: number): Promise<void> {
  return request<void>({ url: `/products/${id}`, method: 'DELETE' });
}

/** 商品销售统计（admin）。 */
export function getProductStats(): Promise<ProductSalesStats> {
  return request<ProductSalesStats>({ url: '/admin/products/stats', method: 'GET' });
}

/** 批量上下架（admin）。 */
export function batchProductStatus(payload: BatchProductStatusPayload): Promise<{ updated: number }> {
  return request<{ updated: number }>({ url: '/admin/products/batch-status', method: 'POST', data: payload });
}

export const productApi = {
  list: listProducts,
  create: createProduct,
  update: updateProduct,
  remove: removeProduct,
  stats: getProductStats,
  batchStatus: batchProductStatus,
};
