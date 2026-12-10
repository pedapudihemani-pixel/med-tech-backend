import { User, UserRole } from './entities/user.entity';

export function serializeUser(user: User) {
  const base = {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    address: user.address ?? null,
    isVerified: Boolean(user.isVerified),
    isEmailVerified: Boolean(user.isEmailVerified),
    avatarUrl: user.avatarUrl ?? null,
    unreadNotificationsCount: user.unreadNotificationsCount ?? 0,
  };

  if (user.role === UserRole.BUYER) {
    return {
      ...base,
      hospitalName: user.hospitalName ?? null,
      hospitalRegNo: user.hospitalRegNo ?? null,
      bedCount: user.bedCount ?? null,
    };
  }

  if (user.role === UserRole.VENDOR) {
    return {
      ...base,
      companyName: user.companyName ?? null,
      businessType: user.businessType ?? null,
      certifications: Array.isArray(user.certifications)
        ? user.certifications
        : [],
      gstin: user.gstin ?? null,
    };
  }

  return base;
}
