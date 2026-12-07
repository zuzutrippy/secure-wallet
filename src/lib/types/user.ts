// src/lib/types/user.ts
import type {
	userProfile,
	userSettings,
	userRoleEnum,
	userStatusEnum
} from '$lib/server/db/schema';

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];

export type UserProfile = typeof userProfile.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
