import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Min,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Dr. Rajesh Sharma' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '+91 98110 23456' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: 'Dock 4, Radiology Complex, Metro General Hospital, New Delhi',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=300',
  })
  @IsOptional()
  @IsUrl()
  avatarUrl?: string;

  // Buyer-specific optional fields
  @ApiPropertyOptional({ example: 'Metro General Multi-Specialty Hospital' })
  @IsOptional()
  @IsString()
  hospitalName?: string;

  @ApiPropertyOptional({ example: 'DEL/HOSP/2019/8492' })
  @IsOptional()
  @IsString()
  hospitalRegNo?: string;

  @ApiPropertyOptional({ example: 450 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bedCount?: number;

  // Vendor-specific optional fields
  @ApiPropertyOptional({ example: 'Apex MedTech Solutions Ltd.' })
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiPropertyOptional({ example: 'Authorized Distributor' })
  @IsOptional()
  @IsString()
  businessType?: string;

  @ApiPropertyOptional({
    example: ['ISO 13485', 'CDSCO Registered', 'CE Certified'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  certifications?: string[];

  @ApiPropertyOptional({ example: '29AAAAA0000A1Z5' })
  @IsOptional()
  @IsString()
  gstin?: string;
}
