import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/user.entity';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private dataSource: DataSource,
    private authService: AuthService,
  ) {}

  async findAll() {
    return this.userRepository.query(`
      SELECT
        u.id,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.is_active,
        ur.branch_id,
        b.name AS branch_name,
        r.role_name
      FROM "Users" u
      INNER JOIN "UserRoles" ur ON ur.user_id = u.id
      INNER JOIN "Roles" r ON r.id = ur.role_id
      LEFT JOIN "Branches" b ON b.id = ur.branch_id
      WHERE r.role_name = 'BRANCH_STAFF'
      ORDER BY u.id DESC
    `);
  }
  async createStaff(data: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
    branch_id: number;
  }) {
    const existing = await this.userRepository.findOne({
      where: [{ email: data.email }, { phone: data.phone }],
    });

    if (existing) {
      throw new BadRequestException(
        'Bu e-posta adresi veya telefon numarası zaten kayıtlı.',
      );
    }

    const branch = await this.dataSource.query(
      'SELECT id FROM "Branches" WHERE id = $1 AND is_active = true',
      [data.branch_id],
    );

    if (branch.length === 0) {
      throw new NotFoundException('Şube bulunamadı veya aktif değil.');
    }

    const staffRoles = await this.dataSource.query(
      'SELECT id FROM "Roles" WHERE role_name = $1',
      ['BRANCH_STAFF'],
    );

    if (staffRoles.length === 0) {
      throw new NotFoundException('BRANCH_STAFF rolü bulunamadı.');
    }

    const password_hash = await bcrypt.hash(data.password, 10);

    return this.dataSource.transaction(async (manager) => {
      const user = manager.create(User, {
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        phone: data.phone,
        password_hash,
        is_active: true,
      });

      await manager.save(User, user);

      await manager.query(
        `INSERT INTO "UserRoles" ("user_id", "role_id", "branch_id")
       VALUES ($1, $2, $3)`,
        [user.id, staffRoles[0].id, data.branch_id],
      );

      return {
        message: 'Personel hesabı başarıyla oluşturuldu.',
        userId: user.id,
      };
    });
  }
  async updateStaff(
    id: number,
    data: {
      first_name?: string;
      last_name?: string;
      email?: string;
      phone?: string;
      branch_id?: number;
    },
  ) {
    return this.dataSource.transaction(async (manager) => {
      const staff = await manager.query(
        `SELECT u.id
       FROM "Users" u
       INNER JOIN "UserRoles" ur ON ur.user_id = u.id
       INNER JOIN "Roles" r ON r.id = ur.role_id
       WHERE u.id = $1 AND r.role_name = 'BRANCH_STAFF'`,
        [id],
      );

      if (staff.length === 0) {
        throw new NotFoundException('Personel bulunamadı.');
      }

      if (data.email) {
        const existingEmail = await manager.query(
          'SELECT id FROM "Users" WHERE email = $1 AND id != $2',
          [data.email, id],
        );

        if (existingEmail.length > 0) {
          throw new BadRequestException('Bu e-posta adresi zaten kayıtlı.');
        }
      }

      if (data.phone) {
        const existingPhone = await manager.query(
          'SELECT id FROM "Users" WHERE phone = $1 AND id != $2',
          [data.phone, id],
        );

        if (existingPhone.length > 0) {
          throw new BadRequestException('Bu telefon numarası zaten kayıtlı.');
        }
      }

      if (data.branch_id !== undefined) {
        const branch = await manager.query(
          'SELECT id FROM "Branches" WHERE id = $1 AND is_active = true',
          [data.branch_id],
        );

        if (branch.length === 0) {
          throw new NotFoundException('Şube bulunamadı veya aktif değil.');
        }

        await manager.query(
          `UPDATE "UserRoles"
         SET branch_id = $1
         WHERE user_id = $2
           AND role_id = (
             SELECT id FROM "Roles" WHERE role_name = 'BRANCH_STAFF'
           )`,
          [data.branch_id, id],
        );
      }

      const { branch_id, ...userData } = data;

      if (Object.keys(userData).length > 0) {
        await manager.update(User, id, userData);
      }

      return {
        message: 'Personel bilgileri başarıyla güncellendi.',
      };
    });
  }
  async updateStaffStatus(id: number, is_active: boolean) {
    const staff = await this.dataSource.query(
      `SELECT u.id
     FROM "Users" u
     INNER JOIN "UserRoles" ur ON ur.user_id = u.id
     INNER JOIN "Roles" r ON r.id = ur.role_id
     WHERE u.id = $1 AND r.role_name = 'BRANCH_STAFF'`,
      [id],
    );

    if (staff.length === 0) {
      throw new NotFoundException('Personel bulunamadı.');
    }

    await this.userRepository.update(id, { is_active });

    return {
      message: is_active
        ? 'Personel hesabı aktifleştirildi.'
        : 'Personel hesabı pasifleştirildi.',
    };
  }

  async deleteStaff(id: number, userId: number, password: string) {
    // Yönetici şifresini doğrula
    await this.authService.verifyPassword(userId, password);

    return this.dataSource.transaction(async (manager) => {
      // Kullanıcının gerçekten şube personeli olduğunu kontrol et
      const staff = await manager.query(
        `SELECT u.id
       FROM "Users" u
       INNER JOIN "UserRoles" ur ON ur.user_id = u.id
       INNER JOIN "Roles" r ON r.id = ur.role_id
       WHERE u.id = $1 AND r.role_name = 'BRANCH_STAFF'`,
        [id],
      );

      if (staff.length === 0) {
        throw new NotFoundException('Personel bulunamadı.');
      }

      // Geçmiş veya ilişkili kayıtları kontrol et
      const linkedRecords = await manager.query(
        `SELECT
        EXISTS(SELECT 1 FROM "Carts" WHERE user_id = $1) AS has_carts,
        EXISTS(SELECT 1 FROM "Orders" WHERE user_id = $1) AS has_orders,
        EXISTS(SELECT 1 FROM "Coupons" WHERE user_id = $1) AS has_coupons,
        EXISTS(SELECT 1 FROM "CouponRedemptions" WHERE user_id = $1) AS has_redemptions,
        EXISTS(SELECT 1 FROM "LoyaltyAccounts" WHERE user_id = $1) AS has_loyalty,
        EXISTS(SELECT 1 FROM "RewardQRs" WHERE user_id = $1) AS has_reward_qrs,
        EXISTS(SELECT 1 FROM "AuditLogs" WHERE user_id = $1) AS has_audit_logs`,
        [id],
      );

      if (Object.values(linkedRecords[0]).some(Boolean)) {
        throw new BadRequestException(
          'Personelin ilişkili kayıtları bulunduğu için kalıcı olarak silinemez. Hesabı pasifleştirebilirsiniz.',
        );
      }

      // Önce personelin rol bağlantısını kaldır
      await manager.query(
        `DELETE FROM "UserRoles"
       WHERE user_id = $1
       AND role_id = (
         SELECT id FROM "Roles" WHERE role_name = 'BRANCH_STAFF'
       )`,
        [id],
      );

      // Ardından kullanıcıyı sil
      await manager.delete(User, id);

      return {
        message: 'Personel hesabı kalıcı olarak silindi.',
      };
    });
  }
}
