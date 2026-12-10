import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'dr.sharma@metrogeneral.org' })
  @IsEmail()
  email: string;
}
