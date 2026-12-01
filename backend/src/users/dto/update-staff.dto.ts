import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';

export class UpdateStaffDto {
  @ApiPropertyOptional({ example: 'Ayşe' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  first_name?: string;

  @ApiPropertyOptional({ example: 'Yılmaz' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({ example: 'ayse@cupclub.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '05551234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: 3,
    description: 'Personelin atanacağı yeni şube ID',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  branch_id?: number;
}