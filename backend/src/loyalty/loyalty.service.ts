
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  LoyaltyAccount,
  LoyaltyTransaction,
  RewardQR,
} from './loyalty.entity';

@Injectable()
export class LoyaltyService {
  constructor(
    private readonly dataSource: DataSource,

    @InjectRepository(LoyaltyAccount)
    private readonly accountRepo: Repository<LoyaltyAccount>,

    @InjectRepository(LoyaltyTransaction)
    private readonly txRepo: Repository<LoyaltyTransaction>,

    @InjectRepository(RewardQR)
    private readonly qrRepo: Repository<RewardQR>,
  ) {}

  async getOrCreateAccount(userId: number) {
    let account = await this.accountRepo.findOne({
      where: { user_id: userId },
    });

    if (!account) {
      account = this.accountRepo.create({
        user_id: userId,
        total_points: 0,
        current_stamps: 0,
      });

      account = await this.accountRepo.save(account);
    }

    const history = await this.txRepo.find({
      where: { loyalty_account_id: account.id },
      order: { created_at: 'DESC' },
    });

    return { account, history };
  }

  // Sipariş teslim edildiğinde puan ve damga kazandırır.
  // Bu işlem QR ödül akışından tamamen bağımsızdır.
  async earnFromOrder(
    userId: number,
    orderId: number,
    orderAmount: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(LoyaltyTransaction);

      const existing = await txRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'EARN',
        },
      });

      if (existing) {
        throw new BadRequestException(
          'Bu sipariş için puan kazanımı zaten işlenmiş.',
        );
      }

      let account = await accountRepo.findOne({
        where: { user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!account) {
        account = accountRepo.create({
          user_id: userId,
          total_points: 0,
          current_stamps: 0,
        });
      }

      const earnedPoints = Math.floor(orderAmount * 0.1);
      const earnedStamps = 1;

      account.total_points += earnedPoints;
      account.current_stamps += earnedStamps;

      const savedAccount = await accountRepo.save(account);

      const transaction = txRepo.create({
        loyalty_account_id: savedAccount.id,
        order_id: orderId,
        transaction_type: 'EARN',
        points_changed: earnedPoints,
        stamps_changed: earnedStamps,
      });

      await txRepo.save(transaction);

      return {
        message: 'Puan ve damga eklendi.',
        account: savedAccount,
      };
    });
  }

  // İptal edilen siparişten kazanılmış puan ve damgaları geri alır.
  // Sepette harcanan puanların iadesi ayrı sepet/sipariş akışında yapılır.
  async reverseOrder(userId: number, orderId: number) {
    return this.dataSource.transaction(async (manager) => {
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(LoyaltyTransaction);

      const earnTx = await txRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'EARN',
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!earnTx) {
        throw new NotFoundException(
          'İptal edilecek puan kazanımı bulunamadı.',
        );
      }

      const alreadyReversed = await txRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'REVERSAL',
        },
      });

      if (alreadyReversed) {
        throw new BadRequestException(
          'Bu siparişin kazanımları zaten geri alınmış.',
        );
      }

      const account = await accountRepo.findOne({
        where: { user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!account) {
        throw new NotFoundException('Sadakat hesabı bulunamadı.');
      }

      account.total_points = Math.max(
        0,
        account.total_points - earnTx.points_changed,
      );

      account.current_stamps = Math.max(
        0,
        account.current_stamps - earnTx.stamps_changed,
      );

      await accountRepo.save(account);

      const reversalTx = txRepo.create({
        loyalty_account_id: account.id,
        order_id: orderId,
        transaction_type: 'REVERSAL',
        points_changed: -earnTx.points_changed,
        stamps_changed: -earnTx.stamps_changed,
      });

      await txRepo.save(reversalTx);

      return {
        message: 'Sipariş kazanımları geri alındı.',
        account,
      };
    });
  }

  // 10 damga karşılığında ücretsiz Türk kahvesi QR kodu üretir.
  // Bu metot puan bakiyesini okumaz, kontrol etmez veya değiştirmez.
  async generateRewardQR(userId: number, rewardType: string) {
    if (rewardType !== 'TURKISH_COFFEE') {
      throw new BadRequestException(
        'Şu anda yalnızca ücretsiz Türk kahvesi ödülü kullanılabilir.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const qrRepo = manager.getRepository(RewardQR);

      const account = await accountRepo.findOne({
        where: { user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!account) {
        throw new NotFoundException('Sadakat hesabı bulunamadı.');
      }

      if (account.current_stamps < 10) {
        throw new BadRequestException(
          'Ücretsiz Türk kahvesi için 10 damga biriktirmelisiniz.',
        );
      }

      const now = new Date();

      const existingQR = await qrRepo
        .createQueryBuilder('qr')
        .setLock('pessimistic_write')
        .where('qr.user_id = :userId', { userId })
        .andWhere('qr.reward_type = :rewardType', { rewardType })
        .andWhere('qr.is_used = false')
        .andWhere('qr.expires_at > :now', { now })
        .orderBy('qr.created_at', 'DESC')
        .getOne();

      if (existingQR) {
        return existingQR;
      }

      const token =
        `CC-REWARD-${userId}-${Date.now()}-` +
        Math.random().toString(36).slice(2, 10).toUpperCase();

      const qr = qrRepo.create({
        user_id: userId,
        reward_type: 'TURKISH_COFFEE',
        qr_code_token: token,
        is_used: false,
        expires_at: new Date(Date.now() + 15 * 60 * 1000),
      });

      return qrRepo.save(qr);
    });
  }

  // QR okutulduğunda yalnızca 10 damga düşer.
  // Puan bakiyesi bu işlemde kullanılmaz ve yanıtta döndürülmez.
  async consumeRewardQR(qrToken: string) {
    if (!qrToken?.trim()) {
      throw new BadRequestException('QR kodu boş olamaz.');
    }

    return this.dataSource.transaction(async (manager) => {
      const qrRepo = manager.getRepository(RewardQR);
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(LoyaltyTransaction);

      const qr = await qrRepo.findOne({
        where: { qr_code_token: qrToken.trim() },
        lock: { mode: 'pessimistic_write' },
      });

      if (!qr) {
        throw new NotFoundException('Geçersiz QR kodu.');
      }

      if (qr.is_used) {
        throw new BadRequestException(
          'Bu QR ödül kodu daha önce kullanılmış.',
        );
      }

      if (!qr.expires_at || new Date() > qr.expires_at) {
        throw new BadRequestException('Bu QR kodunun süresi dolmuş.');
      }

      if (qr.reward_type !== 'TURKISH_COFFEE') {
        throw new BadRequestException('Geçersiz ödül türü.');
      }

      const account = await accountRepo.findOne({
        where: { user_id: qr.user_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!account) {
        throw new NotFoundException(
          'Müşterinin sadakat hesabı bulunamadı.',
        );
      }

      if (account.current_stamps < 10) {
        throw new BadRequestException(
          'Ödülü kullanmak için yeterli damga bulunmuyor.',
        );
      }

      account.current_stamps -= 10;
      await accountRepo.save(account);

      qr.is_used = true;
      await qrRepo.save(qr);

      const transaction = txRepo.create({
        loyalty_account_id: account.id,
        order_id: null,
        transaction_type: 'STAMP_REDEEM',
        stamps_changed: -10,
      });

      await txRepo.save(transaction);

      return {
        message: 'Ücretsiz Türk kahvesi ödülü başarıyla kullanıldı.',
        reward: 'TURKISH_COFFEE',
        stampsSpent: 10,
        remainingStamps: account.current_stamps,
      };
    });
  }
}
