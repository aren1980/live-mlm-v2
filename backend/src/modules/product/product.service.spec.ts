import { ProductService } from './product.service';
import { Product } from '../../entities/product.entity';
import { ProductCategory, ProductStatus } from '../../common/enums';

describe('ProductService（销售统计/批量上下架）', () => {
  let service: ProductService;
  let productRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    remove: jest.Mock;
    findAndCount: jest.Mock;
    update: jest.Mock;
  };
  let orderRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    productRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
      remove: jest.fn(async (v: unknown) => v),
      findAndCount: jest.fn(async () => [[], 0]),
      update: jest.fn(async () => ({ affected: 0 })),
    };
    orderRepo = { createQueryBuilder: jest.fn() };
    service = new ProductService(productRepo as never, orderRepo as never);
  });

  it('getSalesStats：按商品聚合销量/销售额/PV，并汇总', async () => {
    productRepo.find.mockResolvedValue([
      {
        id: 1,
        name: '商品A',
        category: ProductCategory.PRODUCT,
        status: ProductStatus.ON_SALE,
        price: '100.00',
        pv: 100,
      } as Product,
    ]);

    const builder: Record<string, jest.Mock> = {};
    ['select', 'addSelect', 'where', 'groupBy'].forEach((name) => {
      builder[name] = jest.fn(() => builder);
    });
    builder.getRawMany = jest.fn(async () => [
      { productId: '1', salesCount: '3', salesAmount: '300.00', totalPv: '300' },
    ]);
    orderRepo.createQueryBuilder.mockReturnValue(builder);

    const result = await service.getSalesStats();

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ productId: 1, salesCount: 3, salesAmount: '300.00', totalPv: 300 });
    expect(result.summary.totalSalesCount).toBe(3);
    expect(result.summary.totalSalesAmount).toBe('300.00');
  });

  it('batchStatus：批量更新商品状态并返回影响行数', async () => {
    productRepo.update.mockResolvedValue({ affected: 2 });

    const result = await service.batchStatus([1, 2], ProductStatus.OFF_SALE);

    expect(productRepo.update).toHaveBeenCalled();
    expect(result.updated).toBe(2);
  });
});
