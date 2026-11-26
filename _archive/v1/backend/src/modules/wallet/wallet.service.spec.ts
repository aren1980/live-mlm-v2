import { WalletService } from './wallet.service';
import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { WalletTransactionType } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('WalletService', () => {
  let service: WalletService;
  let walletRepo: { findOne: jest.Mock };
  let walletTransactionRepo: { findAndCount: jest.Mock };

  beforeEach(() => {
    walletRepo = { findOne: jest.fn() };
    walletTransactionRepo = { findAndCount: jest.fn(async () => [[], 0]) };
    service = new WalletService(walletRepo as never, walletTransactionRepo as never);
  });

  it('getMyWallet：返回当前用户钱包', async () => {
    const wallet = {
      userId: 7,
      balance: '120.00',
      frozenBalance: '30.00',
      totalEarned: '500.00',
      totalWithdrawn: '100.00',
    } as Wallet;
    walletRepo.findOne.mockResolvedValue(wallet);

    const result = await service.getMyWallet(7);

    expect(walletRepo.findOne).toHaveBeenCalledWith({ where: { userId: 7 } });
    expect(result).toEqual(wallet);
    expect(result.balance).toBe('120.00');
    expect(result.frozenBalance).toBe('30.00');
    expect(result.totalEarned).toBe('500.00');
    expect(result.totalWithdrawn).toBe('100.00');
  });

  it('getMyWallet：钱包不存在抛出业务异常', async () => {
    walletRepo.findOne.mockResolvedValue(null);

    await expect(service.getMyWallet(999)).rejects.toBeInstanceOf(BizException);
  });

  it('listTransactions：会员仅查询本人流水并按 type 筛选', async () => {
    const items = [
      { id: 1, userId: 7, type: WalletTransactionType.CREDIT, amount: '100.00', balanceAfter: '100.00' },
    ] as WalletTransaction[];
    walletTransactionRepo.findAndCount.mockResolvedValue([items, 1]);

    const result = await service.listTransactions(7, { type: WalletTransactionType.CREDIT });

    expect(walletTransactionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 7, type: WalletTransactionType.CREDIT },
      }),
    );
    expect(result.total).toBe(1);
    expect(result.items).toEqual(items);
  });

  it('adminListTransactions：可按 userId 筛选', async () => {
    walletTransactionRepo.findAndCount.mockResolvedValue([[], 0]);

    await service.adminListTransactions({ userId: 7 });

    expect(walletTransactionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 } }),
    );
  });
});
