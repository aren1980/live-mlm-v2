import { WalletService } from './wallet.service';
import { Wallet } from '../../entities/wallet.entity';
import { BizException } from '../../common/exceptions/business.exception';

describe('WalletService', () => {
  let service: WalletService;
  let walletRepo: { findOne: jest.Mock };

  beforeEach(() => {
    walletRepo = { findOne: jest.fn() };
    service = new WalletService(walletRepo as never);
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
});
