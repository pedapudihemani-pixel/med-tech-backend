import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({
    example: '5a4b3c2d1e0f...',
    description: 'Cryptographic time-limited email verification token',
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}
