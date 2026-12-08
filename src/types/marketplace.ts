export type MarketplaceMode = 'buyer' | 'seller';
export type UserRole = 'user' | 'admin';

export interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  projectUrl?: string;
  imageUrl?: string;
}

export interface UserPublicProfile {
  uid: string;
  fullName: string;
  avatarUrl?: string;
  college: string;
  course?: string;
  branch?: string;
  graduationYear?: number;
  skills?: string[];
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioItems?: PortfolioItem[];
  activeMode: MarketplaceMode;
  isSellerEnabled: boolean;
  onboardingComplete: boolean;
  isSuspended: boolean;
  avgRating: number;
  reviewCount: number;
  completedOrders: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateAccount {
  uid: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GigStatus = 'draft' | 'published' | 'paused' | 'flagged';
export type PackageTierKey = 'basic' | 'standard' | 'premium';

export interface GigPackage {
  title: string;
  description: string;
  priceInr: number;
  deliveryDays: number;
  revisions: number;
}

export interface Gig {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerCollege: string;
  sellerAvatar?: string;
  title: string;
  category: string;
  description: string;
  tags: string[];
  coverImage: string;
  galleryUrls?: string[];
  packages: {
    basic: GigPackage;
    standard?: GigPackage;
    premium?: GigPackage;
  };
  startingPriceInr: number;
  minDeliveryDays: number;
  status: GigStatus;
  avgRating: number;
  reviewCount: number;
  orderCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProjectStatus = 'open' | 'in_progress' | 'completed' | 'closed' | 'flagged';

export interface Project {
  id: string;
  buyerId: string;
  buyerName: string;
  title: string;
  category: string;
  description: string;
  skillsRequired: string[];
  budgetMinInr: number;
  budgetMaxInr: number;
  deadline: string;
  status: ProjectStatus;
  hiredFreelancerId?: string;
  proposalCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProposalStatus = 'pending' | 'shortlisted' | 'accepted' | 'rejected';

export interface Proposal {
  id: string;
  projectId: string;
  buyerId: string;
  freelancerId: string;
  freelancerName: string;
  freelancerCollege: string;
  freelancerAvatar?: string;
  coverLetter: string;
  bidAmountInr: number;
  deliveryDays: number;
  status: ProposalStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectInvitation {
  id: string;
  projectId: string;
  projectTitle: string;
  buyerId: string;
  buyerName: string;
  freelancerId: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OrderStatus =
  | 'pending_payment'
  | 'active'
  | 'delivered'
  | 'revision_requested'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export interface Order {
  id: string;
  sourceType: 'gig' | 'project';
  gigId?: string;
  packageTier?: string;
  projectId?: string;
  proposalId?: string;
  title: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  amountInr: number;
  deliveryDays: number;
  maxRevisions: number;
  revisionsUsed: number;
  status: OrderStatus;
  paymentStatus: 'unpaid' | 'paid_verified' | 'refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentVerificationToken?: string;
  latestDeliveryNote?: string;
  latestDeliveryFileUrl?: string;
  latestDeliveryFileName?: string;
  revisionNote?: string;
  reviewedByBuyer: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderDelivery {
  id: string;
  orderId: string;
  authorId: string;
  kind: 'delivery' | 'revision_request' | 'approval';
  note: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: unknown;
}

export interface Transaction {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  amountPaise: number;
  amountInr: number;
  currency: 'INR';
  razorpayOrderId: string;
  razorpayPaymentId: string;
  verificationToken: string;
  mode: 'live' | 'sandbox';
  status: 'verified' | 'refunded';
  createdAt?: unknown;
}

export interface Conversation {
  id: string;
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  projectId?: string;
  orderId?: string;
  contextTitle?: string;
  lastMessage: string;
  lastMessageAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Message {
  id: string;
  conversationId: string;
  participantA: string;
  participantB: string;
  senderId: string;
  senderName: string;
  body: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'message' | 'proposal' | 'order' | 'review' | 'dispute' | 'invitation';
  title: string;
  body: string;
  targetView?: string;
  targetId?: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface Review {
  id: string;
  orderId: string;
  gigId?: string;
  reviewerId: string;
  reviewerName: string;
  revieweeId: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface Dispute {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  openedById: string;
  reason: string;
  status: 'open' | 'resolved_release' | 'resolved_refund' | 'dismissed';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: 'gig' | 'project' | 'user';
  targetId: string;
  targetTitle: string;
  reason: string;
  status: 'open' | 'action_taken' | 'dismissed';
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CATEGORIES = [
  'Web & App Engineering',
  'UI/UX & Graphic Design',
  'Video, Motion & Audio',
  'Data, AI & Research',
  'Writing & Pitch Decks',
  'Campus Tutoring & Notes',
] as const;

export const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  'Web & App Engineering': '/src/assets/images/cat_web_engineering_1795292079175.jpg',
  'UI/UX & Graphic Design': '/src/assets/images/cat_brand_design_1795292080114.jpg',
  'Video, Motion & Audio': '/src/assets/images/cat_video_media_1795292080748.jpg',
  'Data, AI & Research': '/src/assets/images/cat_web_engineering_1795292079175.jpg',
  'Writing & Pitch Decks': '/src/assets/images/cat_brand_design_1795292080114.jpg',
  'Campus Tutoring & Notes': '/src/assets/images/hero_campus_studio_1795292080181.jpg',
};
