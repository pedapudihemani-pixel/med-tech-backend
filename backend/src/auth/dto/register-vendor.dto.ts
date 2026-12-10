import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RegisterVendorDto {
  @ApiProperty({ example: 'BioHealth Instruments Corp.' })
  @IsString()
  @IsNotEmpty()
  companyName: string;

  @ApiProperty({ example: 'Manufacturer' })
  @IsString()
  @IsNotEmpty()
  businessType: string;

  @ApiProperty({ example: 'Suresh Nair' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'contracts@biohealth.in' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '+91 98450 11223' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: 'Peenya Industrial Area, Bengaluru, Karnataka' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: 'SecurePassword123!' })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({
    example: ['ISO 13485:2016', 'CDSCO Class C/D', 'CE Marked'],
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
