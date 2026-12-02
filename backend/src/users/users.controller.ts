import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { UpdateStaffStatusDto } from './dto/update-staff-status.dto';

@ApiTags('Users (Personel Yönetimi)')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CENTRAL_ADMIN')
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get()
@ApiOperation({ summary: 'Tüm şube personellerini listeler' })
getAllStaff() {
  return this.usersService.findAll();
}
@Post()
@ApiOperation({ summary: 'Yeni şube personeli oluşturur' })
createStaff(@Body() dto: CreateStaffDto) {
  return this.usersService.createStaff(dto);
}
@Patch(':id')
@ApiOperation({ summary: 'Şube personeli bilgilerini günceller' })
updateStaff(
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: UpdateStaffDto,
) {
  return this.usersService.updateStaff(id, dto);
}
@Patch(':id/status')
@ApiOperation({ summary: 'Personel hesabını aktif veya pasif yapar' })
@Patch(':id/status')
@ApiOperation({ summary: 'Personel hesabını aktif veya pasif yapar' })
updateStaffStatus(
  @Param('id', ParseIntPipe) id: number,
  @Body() dto: UpdateStaffStatusDto,
) {
  return this.usersService.updateStaffStatus(id, dto.is_active);
}
  @Delete(':id')
@ApiBearerAuth()
@ApiOperation({ summary: 'Yönetici şifresiyle şube personelini kalıcı olarak siler' })
deleteStaff(
  @Param('id', ParseIntPipe) id: number,
  @Body('password') password: string,
  @Req() req: { user: { id: number } },
) {
  return this.usersService.deleteStaff(id, req.user.id, password);
}
}