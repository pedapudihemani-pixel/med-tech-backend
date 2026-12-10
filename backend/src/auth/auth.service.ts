import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'crypto';
import { MoreThan, Repository } from 'typeorm';
import {
  User,
  UserRole,
  VerificationStatus,
} from '../users/entities/user.entity';
import { serializeUser } from '../users/user-serializer';
import { EmailService } from './email.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterBuyerDto } from './dto/register-buyer.dto';
import { RegisterVendorDto } from './dto/register-vendor.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { EmailVerificationToken } from './entities/email-verification-token.entity';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { RefreshToken } from './entities/refresh-token.entity';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessExpiresIn: number;
  private readonly refreshExpiresIn: number;
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly autoVerifyNewUsers: boolean;

  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepo: Repository<RefreshToken>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokensRepo: Repository<PasswordResetToken>,
    @InjectRepository(EmailVerificationToken)
    private readonly emailTokensRepo: Repository<EmailVerificationToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    this.accessExpiresIn = Number(
      this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || 86400,
    );
    this.refreshExpiresIn = Number(
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || 604800,
    );
    this.accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ||
      'med-tech-default-access-secret';
    this.refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      'med-tech-default-refresh-secret';
    this.autoVerifyNewUsers =
      this.configService.get<string>('AUTO_VERIFY_NEW_USERS') !== 'false';
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async issueTokens(user: User) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: this.accessExpiresIn,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.refreshSecret,
        expiresIn: this.refreshExpiresIn,
      }),
    ]);

    const expiresAt = new Date(Date.now() + this.refreshExpiresIn * 1000);
    const tokenEntity = this.refreshTokensRepo.create({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      isRevoked: false,
      expiresAt,
    });
    await this.refreshTokensRepo.save(tokenEntity);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessExpiresIn,
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersRepo.findOne({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Incorrect email or password.');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Incorrect email or password.');
    }

    if (!user.isVerified) {
      throw new ForbiddenException(
        'Account pending administrative verification.',
      );
    }

    if (!user.isEmailVerified && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Please verify your email address before signing in. Check your email inbox for the verification link.',
      );
    }

    const tokens = await this.issueTokens(user);

    return {
      success: true,
      message: 'Login successful',
      data: {
        tokens,
        user: serializeUser(user),
      },
    };
  }

  async registerBuyer(dto: RegisterBuyerDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.usersRepo.create({
      role: UserRole.BUYER,
      name: dto.name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: dto.phone.trim(),
      address: dto.address.trim(),
      hospitalName: dto.hospitalName.trim(),
      hospitalRegNo: dto.hospitalRegNo?.trim() ?? null,
      bedCount: dto.bedCount ?? null,
      isVerified: this.autoVerifyNewUsers,
      isEmailVerified: false,
      verificationStatus: this.autoVerifyNewUsers
        ? VerificationStatus.APPROVED
        : VerificationStatus.PENDING,
      unreadNotificationsCount: 0,
    });

    await this.usersRepo.save(user);

    // Generate secure email verification token (24h validity)
    const verificationToken = randomBytes(32).toString('hex');
    const verificationEntity = this.emailTokensRepo.create({
      userId: user.id,
      email: normalizedEmail,
      tokenHash: this.hashToken(verificationToken),
      isUsed: false,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    await this.emailTokensRepo.save(verificationEntity);

    // Send verification email with App Link / Custom Link (async so response is instant)
    this.emailService
      .sendVerificationEmail(normalizedEmail, verificationToken, user.name)
      .catch((err) => this.logger.error(`Failed to send verification email: ${err}`));

    const tokens = await this.issueTokens(user);
    const { httpsLink } = this.emailService.getVerificationLinks(verificationToken);

    return {
      success: true,
      message:
        'Account registered successfully. A verification link has been sent to your email.',
      data: {
        tokens,
        user: serializeUser(user),
        verificationToken,
        verificationLink: httpsLink,
      },
    };
  }

  async registerVendor(dto: RegisterVendorDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.usersRepo.create({
      role: UserRole.VENDOR,
      name: dto.name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: dto.phone.trim(),
      address: dto.address.trim(),
      companyName: dto.companyName.trim(),
      businessType: dto.businessType.trim(),
      certifications: dto.certifications ?? [],
      gstin: dto.gstin?.trim() ?? null,
      isVerified: this.autoVerifyNewUsers,
      isEmailVerified: false,
      verificationStatus: this.autoVerifyNewUsers
        ? VerificationStatus.APPROVED
        : VerificationStatus.PENDING,
      unreadNotificationsCount: 0,
    });

    await this.usersRepo.save(user);

    // Generate secure email verification token (24h validity)
    const verificationToken = randomBytes(32).toString('hex');
    const verificationEntity = this.emailTokensRepo.create({
      userId: user.id,
      email: normalizedEmail,
      tokenHash: this.hashToken(verificationToken),
      isUsed: false,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    await this.emailTokensRepo.save(verificationEntity);

    // Send verification email with App Link / Custom Link (async so response is instant)
    this.emailService
      .sendVerificationEmail(normalizedEmail, verificationToken, user.name)
      .catch((err) => this.logger.error(`Failed to send verification email: ${err}`));

    const tokens = await this.issueTokens(user);
    const { httpsLink } = this.emailService.getVerificationLinks(verificationToken);

    return {
      success: true,
      message:
        'Vendor account registered successfully. A verification link has been sent to your email.',
      data: {
        tokens,
        user: serializeUser(user),
        verificationToken,
        verificationLink: httpsLink,
      },
    };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = this.hashToken(dto.token.trim());

    let tokenRecord = await this.emailTokensRepo.findOne({
      where: {
        tokenHash,
        isUsed: false,
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });

    if (!tokenRecord) {
      const usedRecord = await this.emailTokensRepo.findOne({
        where: { tokenHash, isUsed: true },
      });
      if (usedRecord) {
        return {
          success: true,
          message: 'Your email is already verified. You can sign in to your MED TECH account.',
        };
      }
      throw new BadRequestException('Invalid or expired verification token.');
    }

    const user = await this.usersRepo.findOne({
      where: { id: tokenRecord.userId },
    });
    if (!user) {
      throw new BadRequestException('User account not found.');
    }

    user.isEmailVerified = true;
    user.isVerified = true;
    await this.usersRepo.save(user);

    tokenRecord.isUsed = true;
    await this.emailTokensRepo.save(tokenRecord);

    this.logger.log(`[Email Verified] User ${user.email} (${user.id}) marked as verified.`);

    return {
      success: true,
      message: 'Email verified successfully! You can now sign in to your MED TECH account.',
      data: {
        user: serializeUser(user),
      },
    };
  }

  async resendVerification(dto: ResendVerificationDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersRepo.findOne({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return {
        success: true,
        message: 'If an account exists with this email, a verification link has been sent.',
      };
    }

    if (user.isEmailVerified) {
      return {
        success: true,
        message: 'Your email is already verified. You can sign in directly.',
      };
    }

    // Invalidate existing unused verification tokens
    await this.emailTokensRepo.update(
      { userId: user.id, isUsed: false },
      { isUsed: true },
    );

    const verificationToken = randomBytes(32).toString('hex');
    const verificationEntity = this.emailTokensRepo.create({
      userId: user.id,
      email: normalizedEmail,
      tokenHash: this.hashToken(verificationToken),
      isUsed: false,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    await this.emailTokensRepo.save(verificationEntity);

    await this.emailService.sendVerificationEmail(
      normalizedEmail,
      verificationToken,
      user.name,
    );

    return {
      success: true,
      message: 'A new verification link has been sent to your email.',
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersRepo.findOne({
      where: { email: normalizedEmail },
    });

    if (user) {
      // Invalidate previous unused reset tokens for this user
      await this.resetTokensRepo.update(
        { userId: user.id, isUsed: false },
        { isUsed: true },
      );

      // Generate a secure 32-byte crypto token for deep linking (15 min validity)
      const resetToken = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      const resetEntity = this.resetTokensRepo.create({
        userId: user.id,
        email: normalizedEmail,
        otpHash: this.hashToken(resetToken),
        isUsed: false,
        expiresAt,
      });
      await this.resetTokensRepo.save(resetEntity);

      // Send password reset email containing deep links (async to avoid client HTTP timeouts)
      this.emailService
        .sendPasswordResetEmail(normalizedEmail, resetToken, user.name)
        .catch((err) => this.logger.error(`Failed to send password reset email: ${err}`));
    }

    return {
      success: true,
      message: 'Password reset instructions sent to your email.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.resetToken.trim());

    // Lookup valid token by hash (256-bit crypto token is globally unique)
    const tokenRecord = await this.resetTokensRepo.findOne({
      where: {
        otpHash: tokenHash,
        isUsed: false,
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });

    if (!tokenRecord) {
      const usedRecord = await this.resetTokensRepo.findOne({
        where: { otpHash: tokenHash, isUsed: true },
      });
      if (usedRecord) {
        throw new BadRequestException(
          'This password reset link was already used. Please sign in or request a new reset link.',
        );
      }
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const user = await this.usersRepo.findOne({
      where: { id: tokenRecord.userId },
    });
    if (!user) {
      throw new BadRequestException('Account not found.');
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    user.isEmailVerified = true;
    user.isVerified = true;
    await this.usersRepo.save(user);

    tokenRecord.isUsed = true;
    await this.resetTokensRepo.save(tokenRecord);

    // Revoke all active refresh tokens after password change
    await this.refreshTokensRepo.update(
      { userId: user.id, isRevoked: false },
      { isRevoked: true },
    );

    this.logger.log(`[Password Reset] User ${user.email} (${user.id}) successfully updated password.`);

    return {
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
    };
  }

  async refreshToken(dto: RefreshTokenDto) {
    let payload: { sub: string; email: string; role: string };
    try {
      payload = await this.jwtService.verifyAsync(dto.refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const tokenHash = this.hashToken(dto.refreshToken);
    const storedToken = await this.refreshTokensRepo.findOne({
      where: {
        userId: payload.sub,
        tokenHash,
        isRevoked: false,
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token has been revoked.');
    }

    const user = await this.usersRepo.findOne({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    // Rotate refresh token
    storedToken.isRevoked = true;
    await this.refreshTokensRepo.save(storedToken);

    const tokens = await this.issueTokens(user);

    return {
      success: true,
      message: 'Token refreshed successfully',
      data: {
        tokens,
      },
    };
  }

  async getMe(user: User) {
    return {
      success: true,
      message: 'Profile fetched successfully',
      data: {
        user: serializeUser(user),
      },
    };
  }

  async updateProfile(user: User, dto: UpdateProfileDto) {
    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.phone !== undefined) user.phone = dto.phone.trim();
    if (dto.address !== undefined) user.address = dto.address.trim();
    if (dto.avatarUrl !== undefined) user.avatarUrl = dto.avatarUrl;

    if (user.role === UserRole.BUYER) {
      if (dto.hospitalName !== undefined) {
        user.hospitalName = dto.hospitalName.trim();
      }
      if (dto.hospitalRegNo !== undefined) {
        user.hospitalRegNo = dto.hospitalRegNo.trim();
      }
      if (dto.bedCount !== undefined) {
        user.bedCount = dto.bedCount;
      }
    }

    if (user.role === UserRole.VENDOR) {
      if (dto.companyName !== undefined) {
        user.companyName = dto.companyName.trim();
      }
      if (dto.businessType !== undefined) {
        user.businessType = dto.businessType.trim();
      }
      if (dto.certifications !== undefined) {
        user.certifications = dto.certifications;
      }
      if (dto.gstin !== undefined) {
        user.gstin = dto.gstin.trim();
      }
    }

    const updated = await this.usersRepo.save(user);

    return {
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: serializeUser(updated),
      },
    };
  }

  async changePassword(
    user: User,
    currentPassword: string,
    newPassword: string,
  ) {
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      throw new BadRequestException(
        'currentPassword and newPassword (min 8 chars) are required.',
      );
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await this.usersRepo.save(user);
    return {
      success: true,
      message: 'Password changed successfully',
    };
  }

  async logout(user: User, refreshToken?: string) {
    if (refreshToken) {
      await this.refreshTokensRepo.update(
        {
          userId: user.id,
          tokenHash: this.hashToken(refreshToken),
        },
        { isRevoked: true },
      );
    } else {
      await this.refreshTokensRepo.update(
        { userId: user.id, isRevoked: false },
        { isRevoked: true },
      );
    }

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }
}
