import { defineStore } from "pinia";
import { ref } from "vue";

import { getHttp } from "~/composables/use-api";
import { useStorage } from "~/composables/use-storage";
import { API_ENDPOINTS } from "~/config/constants";
import { getNepalDateString } from "~/utils/common";
import { isApiError } from "~/utils/error";
import { useCartStore } from "./cart";

// Cache duration: 5 minutes
const AUTH_CHECK_INTERVAL = 5 * 60 * 1000;

// ─── API response types ────────────────────────────────────────────────────

type PassBenefits = {
  spa: number;
  class: number;
  event: number;
  workshop: number;
  cafe: number;
  salon: number;
};

type UserPass = {
  id: number;
  passId: number;
  name: string;
  description: string;
  startsOn: string;
  endsOn: string;
  status: string;
  notes: string | null;
  giftedBy: string | null;
  passBenefits: PassBenefits;
  validFrom: string;
  validTo: string;
  spaBenefit: number;
  classBenefit: number;
  eventBenefit: number;
  workshopBenefit: number;
  cafeBenefit: number;
  salonBenefit: number;
  currency: string;
  allowedSessionType: string;
};

type MembershipPlan = {
  id: number;
  name: string;
  currency: string;
  description: string;
  isPurchasable: boolean;
  spaBenefit: number;
  classBenefit: number;
  eventBenefit: number;
  workshopBenefit: number;
  guestBenefits: {
    spa: number;
    class: number;
    event: number;
    workshop: number;
    cafe?: number;
    salon?: number;
  };
  memberBenefit: {
    spa: number;
    class: number;
    event: number;
    workshop: number;
    cafe?: number;
    salon?: number;
  };
};

type MembershipOption = {
  id: number;
  frequency: string;
  customDays: number | null;
  price: number;
  isVisible: boolean;
  sortOrder: number;
};

type UserMembership = {
  membershipPlanId: number;
  membershipPlanOptionId: number;
  plan: MembershipPlan;
  option: MembershipOption;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
  validFrom: string;
  validTo: string;
};

type UserProfile = {
  height: number | null;
  weight: number | null;
  injuryHistory: string | null;
  preferences: string | null;
};

type MembershipFreeze = {
  id?: number;
  memberId?: number;
  membershipPlanId?: number;
  startsOn?: string;
  endsOn: string;
  reason?: string;
  status?: string;
  processedById?: number | null;
  processedAt?: string | null;
  adminNote?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

// ──────────────────────────────────────────────────────────────────────────

export const useAuthStore = defineStore("auth", () => {
  const http = getHttp();
  const storage = useStorage();
  // State
  const isAuthenticated = ref(false);
  const unAuthorizedError = ref(false);
  const emailVerificationRequired = ref(false);
  const isCheckingAuth = ref(false);
  const lastAuthCheck = ref<number>(0); // Track last check time
  const hasCheckedAuth = ref(false); // First check of this visit is done
  let latestCheckId = 0;
  let checkInFlight: Promise<void> | null = null;

  const user = ref<{
    id: number | null;
    email: string;
    name: string;
    phoneNumber: string;
    avatar?: string;
    is_active?: boolean;
    isEmailVerified?: boolean;
    role_id?: number | null;
    last_login_at?: string | null;
    membership?: UserMembership | null;
    membershipFreeze?: MembershipFreeze | null;
    passes?: UserPass[] | null;
    profile?: UserProfile | null;
  }>({
    id: null,
    email: "",
    name: "",
    phoneNumber: "",
    avatar: "",
    isEmailVerified: false,
    membership: null,
    membershipFreeze: null,
    passes: null,
    profile: null,
  });

  const permissions = ref<string[]>([]);

  // Load cached user data on store initialization (sessionStorage or localStorage depending on rememberMe)
  const loadUserFromStorage = () => {
    try {
      const parsed = storage.getUserData<Record<string, any>>();
      if (parsed) {
        // Normalize legacy single-object `passes` into an array.
        if (parsed.passes && !Array.isArray(parsed.passes)) {
          parsed.passes = [parsed.passes];
        }
        if (!parsed.phoneNumber && typeof parsed.phone === "string") {
          parsed.phoneNumber = parsed.phone;
        }
        user.value = { ...user.value, ...parsed };
        // If we have stored user data and tokens, assume authenticated
        // (will be verified on next check)
        if (storage.hasRefreshToken()) {
          isAuthenticated.value = true;
        }
      }
    }
    catch {
      // Ignore errors, just proceed without cached data
    }
  };

  // Save user data to sessionStorage or localStorage based on rememberMe (permissions are not persisted)
  const saveUserToStorage = () => {
    try {
      storage.setUserData({
        id: user.value.id,
        email: user.value.email,
        name: user.value.name,
        phone: user.value.phoneNumber,
        phoneNumber: user.value.phoneNumber,
        avatar: user.value.avatar,
        is_active: user.value.is_active,
        isEmailVerified: user.value.isEmailVerified,
        role_id: user.value.role_id,
        last_login_at: user.value.last_login_at,
        membership: user.value.membership,
        membershipFreeze: user.value.membershipFreeze,
        passes: user.value.passes,
        profile: user.value.profile,
      });
    }
    catch {
      // Ignore storage errors
    }
  };

  // Initialize: Load cached user data if available
  loadUserFromStorage();

  // Actions

  const clearAuthData = () => {
    isAuthenticated.value = false;
    user.value = {
      id: null,
      email: "",
      name: "",
      phoneNumber: "",
      avatar: "",
      isEmailVerified: false,
    };
    permissions.value = [];
    try {
      storage.removeUserData();
    }
    catch {
      // Ignore storage errors
    }
  };

  const clearCartItems = () => {
    try {
      const cartStore = useCartStore();
      cartStore.clearCart();
      localStorage.removeItem("cartItems");
      // Drop any checkout state tied to the previous user/session.
      sessionStorage.removeItem("pendingMembershipFreezeRelease");
      sessionStorage.removeItem("pendingPaymentItemIds");
    }
    catch {
      // Ignore storage errors
    }
  };

  const clearData = () => {
    clearAuthData();
    clearCartItems();
  };

  const logout = async (): Promise<void> => {
    const accessToken = storage.getAccessToken();
    const refreshToken = storage.getRefreshToken();

    try {
      storage.removeTokens();
    }
    catch (error: unknown) {
      console.error(error, "Logout Error");
    }
    finally {
      // A check that is still running belongs to the login that just ended.
      latestCheckId++;
      clearData();
      lastAuthCheck.value = 0;
      isCheckingAuth.value = false;
    }

    if (!refreshToken && !accessToken) {
      return;
    }

    try {
      const headers = accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : undefined;
      await http.post(
        API_ENDPOINTS.AUTH.LOGOUT,
        refreshToken ? { refreshToken } : {},
        headers,
      );
    }
    catch (error: unknown) {
      console.error(error, "Logout API Error");
    }
  };

  const checkAuth = async (force = false): Promise<void> => {
    const now = Date.now();

    // Skip if recently checked (unless forced)
    if (!force && now - lastAuthCheck.value < AUTH_CHECK_INTERVAL) {
      return; // Use cached auth state
    }

    // If no tokens, clear auth immediately
    if (!storage.hasRefreshToken()) {
      hasCheckedAuth.value = true;
      clearAuthData();
      clearCartItems();
      return;
    }

    const checkId = ++latestCheckId;
    isCheckingAuth.value = true;
    try {
      const response = (await http.get(API_ENDPOINTS.AUTH.ME)) as {
        success?: boolean;
        code?: string;
        data?: { user?: Record<string, unknown>; permissions?: string[] };
      };
      // A newer check or a logout came in between: this answer is out of date.
      if (checkId !== latestCheckId)
        return;
      const payload = response;
      if (payload) {
        const u = payload as Record<string, unknown>;
        const nextUserId = (u.id as number) ?? null;
        if (
          user.value.id !== null
          && nextUserId !== null
          && user.value.id !== nextUserId
        ) {
          clearCartItems();
        }
        isAuthenticated.value = true;
        user.value.id = nextUserId;
        user.value.email = (u.email as string) ?? "";
        user.value.name = (u.fullName as string) ?? "";
        user.value.phoneNumber = (u.phoneNumber as string) ?? "";
        user.value.isEmailVerified = Boolean((u as any)?.isEmailVerified);
        // user.value.avatar = (u.avatar as string) ?? "";
        // user.value.is_active = u.is_active as boolean | undefined;
        user.value.role_id = (u?.adminRole?.id as number | null) ?? null;
        // user.value.last_login_at = (u.last_login_at as string | null) ?? null;
        user.value.membership = (u.membership as UserMembership | null) ?? null;
        user.value.membershipFreeze
          = (u.membershipFreeze as MembershipFreeze | null) ?? null;
        // auth/me returns `passes` as an array; normalize legacy single-object
        // shapes (cached user_data) into an array as well.
        const rawPasses = u.passes as UserPass[] | UserPass | null | undefined;
        user.value.passes = Array.isArray(rawPasses)
          ? rawPasses
          : rawPasses
            ? [rawPasses]
            : null;
        user.value.profile = (u.profile as UserProfile | null) ?? null;
        permissions.value = Array.isArray(u?.permissions) ? u.permissions : [];
        saveUserToStorage();
        lastAuthCheck.value = now;
      }
    }
    catch (error: unknown) {
      console.error(error, "Check Auth Error");
      // A failed request does not prove the session ended. Keep cached auth
      // and cart data so a later page visit can retry after network recovery.
      if (checkId === latestCheckId && isApiError(error) && error.status === 401) {
        await logout();
      }
    }
    finally {
      hasCheckedAuth.value = true;
      isCheckingAuth.value = false;
    }
  };

  const isMembershipFrozen = (): boolean => {
    if (!user.value.membershipFreeze)
      return false;
    const endsOn = user.value.membershipFreeze.endsOn;
    if (!endsOn)
      return false;

    return endsOn.slice(0, 10) >= getNepalDateString();
  };

  const releaseMembershipFreeze = (): void => {
    if (!user.value.membershipFreeze)
      return;
    user.value.membershipFreeze = null;
    saveUserToStorage();
  };

  // Smart check: only checks if needed (cached)
  const checkAuthIfNeeded = async (): Promise<void> => {
    // Always check on first load (no previous check)
    if (lastAuthCheck.value === 0) {
      await checkAuth(true);
      return;
    }

    // Otherwise use cached check. Pages opened while it runs share one request.
    checkInFlight ??= checkAuth(false).finally(() => {
      checkInFlight = null;
    });
    await checkInFlight;
  };

  const login = async (payload: {
    email: string;
    password: string;
    rememberMe: boolean;
  }): Promise<{
    accessToken?: string;
    refreshToken?: string;
    isEmailVerified: boolean;
    user: any;
    requiresPasswordChange: boolean;
    passwordSetupToken?: string;
    message?: string;
  }> => {
    try {
      unAuthorizedError.value = false;
      const response = (await http.post(
        API_ENDPOINTS.AUTH.LOGIN,
        {
          email: payload.email,
          password: payload.password,
          rememberMe: payload.rememberMe,
        },
      )) as any;
      if (response?.requiresPasswordChange) {
        storage.removeTokens();
        clearAuthData();
        clearCartItems();
        lastAuthCheck.value = 0;
        return {
          isEmailVerified: false,
          user: response.user,
          requiresPasswordChange: true,
          passwordSetupToken: response.passwordSetupToken,
          message: response.message,
        };
      }
      const { accessToken, refreshToken } = response;
      if (accessToken && refreshToken) {
        clearCartItems();
        storage.setTokens(accessToken, refreshToken, payload.rememberMe, {
          accessTokenExpiresIn: response.accessTokenExpiresIn,
          refreshTokenExpiresIn: response.refreshTokenExpiresIn,
        });
        isAuthenticated.value = true;
        // After login, immediately check auth to get user data
        await checkAuth(true);
      }
      return {
        accessToken,
        refreshToken,
        isEmailVerified: response?.user?.isEmailVerified ?? response?.isEmailVerified ?? true,
        user: response?.user,
        requiresPasswordChange: false,
      };
    }
    catch (error: unknown) {
      console.error(error, "Login Error");
      throw error;
    }
  };

  const setupTemporaryPassword = async (payload: {
    passwordSetupToken: string;
    newPassword: string;
  }): Promise<void> => {
    await http.post(
      API_ENDPOINTS.AUTH.SETUP_PASSWORD,
      {
        newPassword: payload.newPassword,
        passwordSetupToken: payload.passwordSetupToken,
      },
    );
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    phoneNumber?: string;
    password: string;
  }): Promise<{
    verificationRequired: boolean;
    verificationEmailSent: boolean;
    isEmailVerified: boolean;
    user: { email: string; id: number };
  }> => {
    try {
      const response = (await http.post(
        API_ENDPOINTS.AUTH.REGISTER,
        payload,
      )) as any;
      const { accessToken, refreshToken } = response;
      if (accessToken && refreshToken) {
        storage.setTokens(accessToken, refreshToken, false, {
          accessTokenExpiresIn: response.accessTokenExpiresIn,
          refreshTokenExpiresIn: response.refreshTokenExpiresIn,
        });
        isAuthenticated.value = true;
        await checkAuth(true);
      }
      return {
        verificationRequired: response.verificationRequired ?? false,
        verificationEmailSent: response.verificationEmailSent ?? false,
        isEmailVerified: response.isEmailVerified ?? true,
        user: response.user ?? { email: payload.email, id: 0 },
      };
    }
    catch (error: unknown) {
      console.error(error, "Register Error");
      throw error;
    }
  };

  const verifyEmail = async (payload: { code: string }): Promise<void> => {
    try {
      await http.post(API_ENDPOINTS.AUTH.VERIFY_EMAIL, payload);
      user.value.isEmailVerified = true;
      saveUserToStorage();
      if (storage.hasRefreshToken()) {
        await checkAuth(true);
      }
    }
    catch (error: unknown) {
      console.error(error, "Verify Email Error");
      throw error;
    }
  };

  const resendVerificationEmail = async (token?: string): Promise<void> => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      await http.post(
        API_ENDPOINTS.AUTH.RESEND_VERIFICATION_EMAIL,
        {},
        headers,
      );
    }
    catch (error: unknown) {
      console.error(error, "Resend Verification Email Error");
      throw error;
    }
  };

  const loginWithGoogle = async (rememberMe = false, redirect = "") => {
    const config = useRuntimeConfig();
    const baseURL = config.public.apiBase;

    storage.setPendingRememberMe(rememberMe);
    storage.setPendingAuthRedirect(redirect);
    const query = rememberMe ? "?rememberMe=true" : "";
    window.location.href = `${baseURL}${API_ENDPOINTS.AUTH.GOOGLE_LOGIN}${query}`;
  };

  const updatePassword = async (payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> => {
    try {
      return (await http.patch(
        API_ENDPOINTS.AUTH.UPDATE_PASSWORD,
        payload,
      )) as any;
    }
    catch (error: unknown) {
      console.error(error, "Update Password Error");
      throw error;
    }
  };

  const setUnAuthorizedError = (value: boolean): void => {
    unAuthorizedError.value = value;
  };

  const setEmailVerificationRequired = (value: boolean): void => {
    emailVerificationRequired.value = value;
  };

  const updateProfile = async (payload: {
    fullName?: string;
    phoneNumber?: string | null;
    height?: number | null;
    weight?: number | null;
    injuryHistory?: string;
    preferences?: string;
  }): Promise<void> => {
    try {
      return (await http.patch(
        API_ENDPOINTS.AUTH.UPDATE_PROFILE,
        payload,
      )) as any;
    }
    catch (error: unknown) {
      console.error(error, "Update Profile Error");
      throw error;
    }
  };

  const forgotPassword = async (payload: { email: string }): Promise<void> => {
    try {
      return (await http.post(
        API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
        payload,
      )) as any;
    }
    catch (error: unknown) {
      console.error(error, "Forgot Password Error");
      throw error;
    }
  };

  const verifyResetOtp = async (payload: {
    email: string;
    code: string;
  }): Promise<void> => {
    try {
      return (await http.post(API_ENDPOINTS.AUTH.VERIFY_OTP, payload)) as any;
    }
    catch (error: unknown) {
      console.error(error, "Verify OTP Error");
      throw error;
    }
  };

  const resetPassword = async (payload: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<void> => {
    try {
      return (await http.post(
        API_ENDPOINTS.AUTH.RESET_PASSWORD,
        payload,
      )) as any;
    }
    catch (error: unknown) {
      console.error(error, "Reset Password Error");
      throw error;
    }
  };

  return {
    isAuthenticated,
    isCheckingAuth,
    hasCheckedAuth,
    unAuthorizedError,
    emailVerificationRequired,
    user,
    permissions,
    isMembershipFrozen,
    releaseMembershipFreeze,
    checkAuth,
    checkAuthIfNeeded,
    login,
    setupTemporaryPassword,
    register,
    loginWithGoogle,
    logout,
    updatePassword,
    setUnAuthorizedError,
    setEmailVerificationRequired,
    updateProfile,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    verifyEmail,
    resendVerificationEmail,
  };
});
