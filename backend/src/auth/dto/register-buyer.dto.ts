import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterBuyerDto {
  @ApiProperty({ example: 'Max Care Super-Specialty Hospital' })
  @IsString()
  @IsNotEmpty()
  hospitalName: string;

  @ApiProperty({ example: 'Dr. Anita Desai' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'procurement@maxcare.org' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '+91 98765 43210' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: 'Sector 14, Gurugram, Haryana - 122001' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: 'SecurePassword123!' })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ example: 'HR/MED/2021/4491' })
  @IsOptional()
  @IsString()
  hospitalRegNo?: string;

  @ApiPropertyOptional({ example: 350 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bedCount?: number;
}
