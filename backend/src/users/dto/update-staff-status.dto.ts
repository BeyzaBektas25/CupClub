import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateStaffStatusDto {
  @ApiProperty({
    example: false,
    description: 'Personelin aktiflik durumu',
  })
  @IsBoolean()
  is_active: boolean;
}