type BookingType = "Session" | "Spa" | "Pass";

export type Booking = {
  id: number;
  bookingId?: number;
  uniqueId?: string;
  bookingCode?: string;
  title: string;
  type: BookingType;
  date?: string;
  time?: string;
  bookingDate?: string;
  scheduledAt?: string;
  location?: string;
  description?: string;
  currency: string;
  quantity: number;
  quantityCancelled: number;
  remainingQuantity: number;
  unitAmount: number;
  totalAmount: number;
  price: string;
  image?: string;
  status: string;
  productId?: number;
  itemType: string;
  refundStatus?: string | null;
  visitors?: any[];
};
