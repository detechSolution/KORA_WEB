type MemberProfile = {
  memberId: number;
  userId: number;
  fullName: string;
  initials: string;
  email: string;
  phoneNumber: string;
  joinedAt: string;
  memberSince: string;
  identificationDocumentUrl: string | null;
  isActive: boolean;
};

type MemberSummary = {
  totalBookings: number;
  todayBookings: number;
  upcomingBookings: number;
  pastBookings: number;
  cancelledBookings: number;
  cancellationRequests?: number;
  activePasses: number;
};

type MemberMembership = {
  isActive: boolean;
  planId: number;
  planName: string;
  description: string;
  optionId: number;
  frequency: string;
  frequencyLabel: string;
  price: number;
  currency: string;
  memberBenefitPercent: number;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
};

type MemberPass = {
  id: number;
  passId: number;
  name: string;
  description: string;
  startsOn: string;
  endsOn: string;
  status: string;
  allowedSessionType: string;
  currency: string;
  price: number;
};

export type MemberDashboardResponse = {
  profile: MemberProfile;
  summary: MemberSummary;
  membership: MemberMembership | null;
  passes: MemberPass[];
};

type MemberBookingVisitor = {
  id: number;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
};

export type MemberBookingItem = {
  id: number;
  itemType: string;
  roomType: string | null;
  venue?: string | null;
  venueType?: string | null;
  location?: string | null;
  referenceId: number;
  title: string;
  description: string | null;
  status: string;
  quantity: number;
  quantityCancelled: number;
  remainingQuantity: number;
  unitAmount: number;
  totalAmount: number;
  currency: string;
  bookingDate: string;
  bookingTime: string;
  scheduledAt: string;
};

type MemberBooking = {
  id: number;
  bookingCode: string;
  itemName: string;
  itemType: string;
  roomType?: string | null;
  venue?: string | null;
  venueType?: string | null;
  location?: string | null;
  serviceOfferingName?: string | null;
  serviceDuration?: string | null;
  productId: number | null;
  status: string;
  bookedAt: string;
  bookedFor: string;
  bookingTime?: string;
  originalAmount: number;
  discountAmount: number;
  amount: number;
  currency: string;
  promoCode?: string | null;
  paymentStatus: string | null;
  visitors: MemberBookingVisitor[];
  bannerUrl: string | null;
  refundStatus: string | null;
  items?: MemberBookingItem[];
};

export type RequestCancellationPayload = {
  requestId: string;
  quantity: number;
  reason?: string;
  notes?: string;
};

export type MemberBookingsResponse = {
  status: string;
  data: MemberBooking[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
