import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private jwtService: JwtService,
  ) {}

  // Yeni kullanıcı kaydı
  async register(data: {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
    date_of_birth: string;
  }) {
    if (!data.password || data.password.length < 6) {
      throw new BadRequestException('Şifre en az 6 karakter olmalıdır.');
    }

    if (!data.date_of_birth) {
      throw new BadRequestException('Doğum tarihi zorunludur.');
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(data.date_of_birth)) {
      throw new BadRequestException(
        'Doğum tarihi YYYY-MM-DD formatında olmalıdır.',
      );
    }

    const [year, month, day] = data.date_of_birth.split('-').map(Number);

    const birthDate = new Date(Date.UTC(year, month - 1, day));

    if (
      birthDate.getUTCFullYear() !== year ||
      birthDate.getUTCMonth() !== month - 1 ||
      birthDate.getUTCDate() !== day
    ) {
      throw new BadRequestException('Geçerli bir doğum tarihi giriniz.');
    }

    const today = new Date();
    const todayUTC = Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    if (birthDate.getTime() > todayUTC) {
      throw new BadRequestException('Doğum tarihi gelecekte olamaz.');
    }

    const existing = await this.userRepo.findOne({
      where: { email: data.email },
    });

    if (existing) {
      throw new BadRequestException('Bu e-posta adresi zaten kayıtlı.');
    }

    const password_hash = await bcrypt.hash(data.password, 10);

    return this.userRepo.manager.transaction(async (manager) => {
      const user = manager.create(User, {
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        password_hash,
        date_of_birth: data.date_of_birth,
      });

      await manager.save(User, user);

      // Yeni kayıt olan herkese varsayılan CUSTOMER rolü ver.
      const customerRoles = await manager.query(
        'SELECT id FROM "Roles" WHERE role_name = $1',
        ['CUSTOMER'],
      );

      if (customerRoles.length === 0) {
        throw new BadRequestException('CUSTOMER rolü bulunamadı.');
      }

      await manager.query(
        `INSERT INTO "UserRoles" ("user_id", "role_id", "branch_id")
         VALUES ($1, $2, NULL)`,
        [user.id, customerRoles[0].id],
      );

      return { message: 'Kayıt başarılı', userId: user.id };
    });
  }
  // Kullanıcı girişi ve token üretimi
  async login(data: { email: string; password: string }) {
    const user = await this.userRepo.findOne({
      where: { email: data.email },
    });

    if (!user) {
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }

    if (user.is_active === false) {
      throw new UnauthorizedException(
        'Hesabınız pasif durumda. Giriş yapamazsınız.',
      );
    }

    const isMatch = await bcrypt.compare(data.password, user.password_hash);

    if (!isMatch) {
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }

    const payload = {
      sub: user.id,
      email: user.email,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        date_of_birth: user.date_of_birth ?? null,
      },
    };
  }

  // Müşterinin doğum tarihini günceller
  async updateDateOfBirth(token: string, date_of_birth: string) {
    if (!date_of_birth) {
      throw new BadRequestException('Doğum tarihi zorunludur.');
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(date_of_birth)) {
      throw new BadRequestException(
        'Doğum tarihi YYYY-MM-DD formatında olmalıdır.',
      );
    }

    const [year, month, day] = date_of_birth.split('-').map(Number);
    const birthDate = new Date(Date.UTC(year, month - 1, day));

    if (
      birthDate.getUTCFullYear() !== year ||
      birthDate.getUTCMonth() !== month - 1 ||
      birthDate.getUTCDate() !== day
    ) {
      throw new BadRequestException('Geçerli bir doğum tarihi giriniz.');
    }

    const today = new Date();
    const todayUTC = Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    if (birthDate.getTime() > todayUTC) {
      throw new BadRequestException('Doğum tarihi gelecekte olamaz.');
    }

    let payload: { sub: number };

    try {
      payload = await this.jwtService.verifyAsync<{ sub: number }>(token);
    } catch {
      throw new UnauthorizedException('Oturum geçersiz veya süresi dolmuş.');
    }

    const user = await this.userRepo.findOne({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('Kullanıcı bulunamadı.');
    }

    const customerRole = await this.userRepo.query(
      `SELECT r.role_name
     FROM "UserRoles" ur
     INNER JOIN "Roles" r ON r.id = ur.role_id
     WHERE ur.user_id = $1 AND r.role_name = 'CUSTOMER'`,
      [user.id],
    );

    if (customerRole.length === 0) {
      throw new UnauthorizedException(
        'Bu işlem yalnızca müşteri hesapları içindir.',
      );
    }

    user.date_of_birth = date_of_birth;
    await this.userRepo.save(user);

    return {
      message: 'Doğum tarihi başarıyla güncellendi.',
      date_of_birth: user.date_of_birth,
    };
  }

  // Yönetici şifresini doğrular
  async verifyPassword(userId: number, password: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('Kullanıcı bulunamadı.');
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      throw new UnauthorizedException('Yönetici şifresi hatalı.');
    }

    return true;
  }

  // Kayıtlı token'ın geçerliliğini kontrol eder
  async validateToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        email: string;
      }>(token);

      const user = await this.userRepo.findOne({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('Kullanıcı bulunamadı.');
      }

      const userRoles = await this.userRepo.query(
        `
        SELECT
          r.role_name AS role,
          ur.branch_id AS "branchId"
        FROM "UserRoles" ur
        INNER JOIN "Roles" r ON r.id = ur.role_id
        WHERE ur.user_id = $1
        `,
        [user.id],
      );

      return {
        user: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
          email: user.email,
          phone: user.phone ?? null,
          date_of_birth: user.date_of_birth ?? null,
        },
        roles: userRoles.map((item: { role: string }) => item.role),
        branchId:
          userRoles.find(
            (item: { role: string; branchId: number | null }) =>
              item.role === 'BRANCH_STAFF',
          )?.branchId ?? null,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('Oturum geçersiz veya süresi dolmuş.');
    }
  }
}
