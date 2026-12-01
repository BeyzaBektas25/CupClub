import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEmail,
  MinLength,
  MaxLength,
  IsPhoneNumber,
  IsInt,
  Min,
} from 'class-validator';

export class CreateStaffDto {
  @ApiProperty({ example: 'Ayşe', description: 'Personelin adı' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiProperty({ example: 'Yılmaz', description: 'Personelin soyadı' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiProperty({ example: 'ayse@cupclub.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '05551234567' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: 'CupClub123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: 1, description: 'Personelin atanacağı şube ID' })
  @IsInt()
  @Min(1)
  branch_id: number;
}