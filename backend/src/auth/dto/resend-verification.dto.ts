import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class ResendVerificationDto {
  @ApiProperty({
    example: 'procurement@metrogeneral.org',
    description: 'Registered user email address',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}
