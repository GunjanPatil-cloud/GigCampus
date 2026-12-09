import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  CATEGORY_FALLBACK_IMAGES,
  Conversation,
  Dispute,
  Gig,
  GigPackage,
  Message,
  NotificationItem,
  Order,
  OrderDelivery,
  PackageTierKey,
  PortfolioItem,
  Project,
  ProjectInvitation,
  Proposal,
  Report,
  Review,
  Transaction,
  UserPrivateAccount,
  UserPublicProfile,
} from '../types/marketplace';

function genId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 14);
  return `${prefix}_${rand}`;
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

async function getBearerHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Authentication required.');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function uploadFileToServer(file: File): Promise<{ url: string; name: string }> {
  const allowed = [
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/zip',
  ];
  if (!allowed.includes(file.type)) {
    throw new Error('Unsupported file format. Upload PNG, JPG, WEBP, PDF, TXT, or ZIP.');
  }
  if (file.size > 3 * 1024 * 1024) {
    throw new Error('File must be 3 MB or smaller.');
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });

  const headers = await getBearerHeader();
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      dataBase64: base64,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed.');
  return { url: data.url, name: data.name };
}

// ---------------------------------------------------------
// Student Profiles & Onboarding
// ---------------------------------------------------------
export async function updateStudentProfile(
  uid: string,
  input: {
    fullName: string;
    college: string;
    course: string;
    branch: string;
    graduationYear: number;
    skills: string[];
    bio: string;
    githubUrl: string;
    linkedinUrl: string;
    avatarUrl: string;
    portfolioItems: PortfolioItem[];
    activeMode: 'buyer' | 'seller';
    isSellerEnabled: boolean;
    onboardingComplete: boolean;
  }
) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: input.fullName.trim().slice(0, 80),
      college: input.college.trim().slice(0, 120),
      course: input.course.trim().slice(0, 80),
      branch: input.branch.trim().slice(0, 80),
      graduationYear: Math.min(2035, Math.max(2015, Math.trunc(input.graduationYear))),
      skills: input.skills.slice(0, 15).map((s) => s.trim().slice(0, 40)).filter(Boolean),
      bio: input.bio.trim().slice(0, 1500),
      githubUrl: sanitizeUrl(input.githubUrl).slice(0, 300),
      linkedinUrl: sanitizeUrl(input.linkedinUrl).slice(0, 300),
      avatarUrl: sanitizeUrl(input.avatarUrl).slice(0, 500),
      portfolioItems: input.portfolioItems.slice(0, 8),
      activeMode: input.activeMode,
      isSellerEnabled: input.isSellerEnabled,
      onboardingComplete: input.onboardingComplete,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeFreelancers(cb: (profiles: UserPublicProfile[]) => void) {
  const q = query(collection(db, 'users'), orderBy('completedOrders', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as UserPublicProfile)
        .filter((u) => u.onboardingComplete && !u.isSuspended);
      cb(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export async function getUserReviews(uid: string): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), where('revieweeId', '==', uid));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as Review));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

// ---------------------------------------------------------
// Gigs Marketplace
// ---------------------------------------------------------
export function subscribePublishedGigs(cb: (gigs: Gig[]) => void) {
  const q = query(collection(db, 'gigs'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Gig))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'gigs')
  );
}

export function subscribeMyGigs(sellerId: string, cb: (gigs: Gig[]) => void) {
  const q = query(collection(db, 'gigs'), where('sellerId', '==', sellerId));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Gig))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'gigs')
  );
}

export async function createOrUpdateGig(
  seller: UserPublicProfile,
  payload: {
    id?: string;
    title: string;
    category: string;
    description: string;
    tags: string[];
    coverImage: string;
    galleryUrls: string[];
    packages: {
      basic: GigPackage;
      standard?: GigPackage;
      premium?: GigPackage;
    };
    status: 'draft' | 'published' | 'paused';
  }
): Promise<string> {
  const gigId = payload.id || genId('gig');
  const cover =
    sanitizeUrl(payload.coverImage) ||
    CATEGORY_FALLBACK_IMAGES[payload.category] ||
    '/src/assets/images/cat_web_engineering_1795292079175.jpg';

  const cleanPkg = (pkg: GigPackage): GigPackage => ({
    title: pkg.title.trim().slice(0, 80),
    description: pkg.description.trim().slice(0, 500),
    priceInr: Math.max(50, Math.min(500000, Number(pkg.priceInr))),
    deliveryDays: Math.max(1, Math.min(180, Math.trunc(Number(pkg.deliveryDays)))),
    revisions: Math.max(0, Math.min(50, Math.trunc(Number(pkg.revisions)))),
  });

  const packages: Gig['packages'] = {
    basic: cleanPkg(payload.packages.basic),
  };
  if (payload.packages.standard) {
    packages.standard = cleanPkg(payload.packages.standard);
  }
  if (payload.packages.premium) {
    packages.premium = cleanPkg(payload.packages.premium);
  }

  const allPrices = [
    packages.basic.priceInr,
    packages.standard?.priceInr,
    packages.premium?.priceInr,
  ].filter((v): v is number => typeof v === 'number');
  const allDays = [
    packages.basic.deliveryDays,
    packages.standard?.deliveryDays,
    packages.premium?.deliveryDays,
  ].filter((v): v is number => typeof v === 'number');

  const commonFields = {
    sellerName: seller.fullName.slice(0, 80),
    sellerCollege: seller.college.slice(0, 120),
    sellerAvatar: seller.avatarUrl || '',
    title: payload.title.trim().slice(0, 120),
    category: payload.category.slice(0, 60),
    description: payload.description.trim().slice(0, 3000),
    tags: payload.tags.slice(0, 8).map((t) => t.trim().slice(0, 30)).filter(Boolean),
    coverImage: cover.slice(0, 500),
    galleryUrls: payload.galleryUrls.map((u) => sanitizeUrl(u)).filter(Boolean).slice(0, 5),
    packages,
    startingPriceInr: Math.min(...allPrices),
    minDeliveryDays: Math.min(...allDays),
    status: payload.status,
    updatedAt: serverTimestamp(),
  };

  try {
    if (payload.id) {
      await updateDoc(doc(db, 'gigs', gigId), commonFields);
    } else {
      await setDoc(doc(db, 'gigs', gigId), {
        id: gigId,
        sellerId: seller.uid,
        ...commonFields,
        avgRating: 0,
        reviewCount: 0,
        orderCount: 0,
        createdAt: serverTimestamp(),
      });
    }
    return gigId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gigs/${gigId}`);
  }
}

export async function deleteGig(gigId: string) {
  try {
    await deleteDoc(doc(db, 'gigs', gigId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `gigs/${gigId}`);
  }
}

export async function getGigReviews(gigId: string): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), where('gigId', '==', gigId));
    const snap = await getDocs(q);
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as Review));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

// ---------------------------------------------------------
// Projects & Proposals
// ---------------------------------------------------------
export function subscribeOpenProjects(cb: (projects: Project[]) => void) {
  const q = query(
    collection(db, 'projects'),
    where('status', 'in', ['open', 'in_progress', 'completed'])
  );
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Project))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
  );
}

export function subscribeBuyerProjects(buyerId: string, cb: (projects: Project[]) => void) {
  const q = query(collection(db, 'projects'), where('buyerId', '==', buyerId));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Project))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
  );
}

export async function createProject(
  buyer: UserPublicProfile,
  payload: {
    title: string;
    category: string;
    description: string;
    skillsRequired: string[];
    budgetMinInr: number;
    budgetMaxInr: number;
    deadline: string;
  }
): Promise<string> {
  const projectId = genId('proj');
  const minB = Math.max(50, Math.min(1000000, Number(payload.budgetMinInr)));
  const maxB = Math.max(minB, Math.min(2000000, Number(payload.budgetMaxInr)));

  try {
    await setDoc(doc(db, 'projects', projectId), {
      id: projectId,
      buyerId: buyer.uid,
      buyerName: buyer.fullName.slice(0, 80),
      title: payload.title.trim().slice(0, 140),
      category: payload.category.slice(0, 60),
      description: payload.description.trim().slice(0, 4000),
      skillsRequired: payload.skillsRequired.slice(0, 12).map((s) => s.trim().slice(0, 40)).filter(Boolean),
      budgetMinInr: minB,
      budgetMaxInr: maxB,
      deadline: payload.deadline.trim().slice(0, 40),
      status: 'open',
      proposalCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}`);
  }
}

export function subscribeProjectProposals(projectId: string, cb: (proposals: Proposal[]) => void) {
  const q = query(
    collection(db, 'projects', projectId, 'proposals'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as Proposal)),
    (err) => handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/proposals`)
  );
}

export async function submitProposal(
  project: Project,
  freelancer: UserPublicProfile,
  payload: {
    coverLetter: string;
    bidAmountInr: number;
    deliveryDays: number;
  }
): Promise<string> {
  const proposalId = `${project.id}_${freelancer.uid}`.slice(0, 128);
  const propRef = doc(db, 'projects', project.id, 'proposals', proposalId);
  const projRef = doc(db, 'projects', project.id);
  const notifId = genId('ntf');

  const batch = writeBatch(db);
  batch.set(propRef, {
    id: proposalId,
    projectId: project.id,
    buyerId: project.buyerId,
    freelancerId: freelancer.uid,
    freelancerName: freelancer.fullName.slice(0, 80),
    freelancerCollege: freelancer.college.slice(0, 120),
    freelancerAvatar: freelancer.avatarUrl || '',
    coverLetter: payload.coverLetter.trim().slice(0, 3000),
    bidAmountInr: Math.max(50, Math.min(2000000, Number(payload.bidAmountInr))),
    deliveryDays: Math.max(1, Math.min(365, Math.trunc(Number(payload.deliveryDays)))),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(projRef, {
    proposalCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: project.buyerId,
    type: 'proposal',
    title: 'New Proposal Received',
    body: `${freelancer.fullName} submitted a ₹${Number(payload.bidAmountInr).toLocaleString('en-IN')} bid for "${project.title.slice(0, 60)}".`,
    targetView: 'projects',
    targetId: project.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return proposalId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}/proposals/${proposalId}`);
  }
}

export async function updateProposalStatus(
  project: Project,
  proposal: Proposal,
  nextStatus: 'shortlisted' | 'rejected'
) {
  try {
    await updateDoc(doc(db, 'projects', project.id, 'proposals', proposal.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}/proposals/${proposal.id}`);
  }
}

export async function hireProposalAndCreateOrder(
  buyer: UserPublicProfile,
  project: Project,
  proposal: Proposal
): Promise<Order> {
  const orderId = genId('ord');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.update(doc(db, 'projects', project.id, 'proposals', proposal.id), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'projects', project.id), {
    status: 'in_progress',
    hiredFreelancerId: proposal.freelancerId,
    updatedAt: serverTimestamp(),
  });

  const orderDoc: Order = {
    id: orderId,
    sourceType: 'project',
    projectId: project.id,
    proposalId: proposal.id,
    title: project.title.slice(0, 160),
    buyerId: buyer.uid,
    buyerName: buyer.fullName.slice(0, 80),
    sellerId: proposal.freelancerId,
    sellerName: proposal.freelancerName.slice(0, 80),
    amountInr: proposal.bidAmountInr,
    deliveryDays: proposal.deliveryDays,
    maxRevisions: 2,
    revisionsUsed: 0,
    status: 'pending_payment',
    paymentStatus: 'unpaid',
    reviewedByBuyer: false,
  };

  batch.set(doc(db, 'orders', orderId), {
    ...orderDoc,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: proposal.freelancerId,
    type: 'proposal',
    title: 'Proposal Accepted',
    body: `${buyer.fullName} hired you for "${project.title.slice(0, 60)}".`,
    targetView: 'dashboard',
    targetId: orderId,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return orderDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }
}

// ---------------------------------------------------------
// Invitations
// ---------------------------------------------------------
export async function sendProjectInvitation(
  buyer: UserPublicProfile,
  project: Project,
  freelancerId: string,
  message: string
) {
  const invId = genId('inv');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.set(doc(db, 'project_invitations', invId), {
    id: invId,
    projectId: project.id,
    projectTitle: project.title.slice(0, 140),
    buyerId: buyer.uid,
    buyerName: buyer.fullName.slice(0, 80),
    freelancerId,
    message: message.trim().slice(0, 1000),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: freelancerId,
    type: 'invitation',
    title: 'Project Invitation',
    body: `${buyer.fullName} invited you to apply for "${project.title.slice(0, 60)}".`,
    targetView: 'dashboard',
    targetId: project.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `project_invitations/${invId}`);
  }
}

export function subscribeIncomingInvitations(freelancerId: string, cb: (items: ProjectInvitation[]) => void) {
  const q = query(
    collection(db, 'project_invitations'),
    where('freelancerId', '==', freelancerId)
  );
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as ProjectInvitation))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'project_invitations')
  );
}

export async function respondToInvitation(invId: string, status: 'accepted' | 'declined') {
  try {
    await updateDoc(doc(db, 'project_invitations', invId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `project_invitations/${invId}`);
  }
}

// ---------------------------------------------------------
// Orders & Razorpay Server-Verified Checkout
// ---------------------------------------------------------
export async function createOrderFromGig(
  buyer: UserPublicProfile,
  gig: Gig,
  tier: PackageTierKey
): Promise<Order> {
  const pkg = gig.packages[tier];
  if (!pkg) throw new Error('Selected package tier is unavailable.');

  const orderId = genId('ord');
  const orderDoc: Order = {
    id: orderId,
    sourceType: 'gig',
    gigId: gig.id,
    packageTier: tier,
    title: `${gig.title} (${tier.toUpperCase()})`.slice(0, 160),
    buyerId: buyer.uid,
    buyerName: buyer.fullName.slice(0, 80),
    sellerId: gig.sellerId,
    sellerName: gig.sellerName.slice(0, 80),
    amountInr: pkg.priceInr,
    deliveryDays: pkg.deliveryDays,
    maxRevisions: pkg.revisions,
    revisionsUsed: 0,
    status: 'pending_payment',
    paymentStatus: 'unpaid',
    reviewedByBuyer: false,
  };

  try {
    await setDoc(doc(db, 'orders', orderId), {
      ...orderDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function initRazorpayOrder(order: Order) {
  const headers = await getBearerHeader();
  const res = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      orderId: order.id,
      amountInr: order.amountInr,
      title: order.title,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not initiate Razorpay order.');
  return data as {
    mode: 'live' | 'sandbox';
    keyId: string;
    razorpayOrderId: string;
    amountPaise: number;
    currency: string;
  };
}

export async function authorizeSandboxPayment(
  razorpayOrderId: string,
  method: 'upi' | 'card' | 'netbanking'
) {
  const headers = await getBearerHeader();
  const res = await fetch('/api/payments/sandbox-authorize', {
    method: 'POST',
    headers,
    body: JSON.stringify({ razorpayOrderId, method }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sandbox payment authorization failed.');
  return data as {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };
}

export async function verifyAndActivateOrderPayment(
  order: Order,
  razorpayPayload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }
) {
  const headers = await getBearerHeader();
  const res = await fetch('/api/payments/verify-payment', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      orderId: order.id,
      ...razorpayPayload,
    }),
  });
  const verification = await res.json();
  if (!res.ok || !verification.verified) {
    throw new Error(verification.error || 'Payment verification failed on server.');
  }

  const txId = genId('txn');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'active',
    paymentStatus: 'paid_verified',
    razorpayOrderId: verification.razorpayOrderId,
    razorpayPaymentId: verification.razorpayPaymentId,
    paymentVerificationToken: verification.verificationToken,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', txId), {
    id: txId,
    orderId: order.id,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    amountPaise: verification.amountPaise,
    amountInr: verification.amountInr,
    currency: 'INR',
    razorpayOrderId: verification.razorpayOrderId,
    razorpayPaymentId: verification.razorpayPaymentId,
    verificationToken: verification.verificationToken,
    mode: verification.mode,
    status: 'verified',
    createdAt: serverTimestamp(),
  });

  if (order.sourceType === 'gig' && order.gigId) {
    batch.update(doc(db, 'gigs', order.gigId), {
      orderCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.sellerId,
    type: 'order',
    title: 'New Funded Order',
    body: `${order.buyerName} funded ₹${order.amountInr.toLocaleString('en-IN')} for "${order.title.slice(0, 60)}".`,
    targetView: 'dashboard',
    targetId: order.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

export function subscribeBuyerOrders(buyerId: string, cb: (orders: Order[]) => void) {
  const q = query(collection(db, 'orders'), where('buyerId', '==', buyerId));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Order))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeSellerOrders(sellerId: string, cb: (orders: Order[]) => void) {
  const q = query(collection(db, 'orders'), where('sellerId', '==', sellerId));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as Order))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeOrderDeliveries(orderId: string, cb: (items: OrderDelivery[]) => void) {
  const q = query(
    collection(db, 'orders', orderId, 'deliveries'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as OrderDelivery)),
    (err) => handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/deliveries`)
  );
}

export async function submitOrderDelivery(
  order: Order,
  sellerId: string,
  note: string,
  attachment?: { url: string; name: string }
) {
  const delId = genId('del');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'delivered',
    latestDeliveryNote: note.trim().slice(0, 2000),
    latestDeliveryFileUrl: attachment?.url || '',
    latestDeliveryFileName: attachment?.name || '',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orders', order.id, 'deliveries', delId), {
    id: delId,
    orderId: order.id,
    authorId: sellerId,
    kind: 'delivery',
    note: note.trim().slice(0, 2000),
    attachmentUrl: attachment?.url || '',
    attachmentName: attachment?.name || '',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.buyerId,
    type: 'order',
    title: 'Work Delivered',
    body: `${order.sellerName} submitted delivery for "${order.title.slice(0, 60)}".`,
    targetView: 'dashboard',
    targetId: order.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function requestOrderRevision(order: Order, buyerId: string, revisionNote: string) {
  if (order.revisionsUsed >= order.maxRevisions) {
    throw new Error('Maximum revision limit reached for this order.');
  }
  const delId = genId('rev');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'revision_requested',
    revisionsUsed: order.revisionsUsed + 1,
    revisionNote: revisionNote.trim().slice(0, 1500),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orders', order.id, 'deliveries', delId), {
    id: delId,
    orderId: order.id,
    authorId: buyerId,
    kind: 'revision_request',
    note: revisionNote.trim().slice(0, 2000),
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.sellerId,
    type: 'order',
    title: 'Revision Requested',
    body: `${order.buyerName} requested a revision on "${order.title.slice(0, 60)}".`,
    targetView: 'dashboard',
    targetId: order.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function approveOrderCompletion(order: Order, buyerId: string) {
  const delId = genId('app');
  const notifId = genId('ntf');
  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'completed',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orders', order.id, 'deliveries', delId), {
    id: delId,
    orderId: order.id,
    authorId: buyerId,
    kind: 'approval',
    note: 'Buyer approved final delivery and marked order completed.',
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', order.sellerId), {
    completedOrders: increment(1),
    updatedAt: serverTimestamp(),
  });

  if (order.sourceType === 'project' && order.projectId) {
    batch.update(doc(db, 'projects', order.projectId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.sellerId,
    type: 'order',
    title: 'Order Approved & Completed',
    body: `${order.buyerName} approved "${order.title.slice(0, 60)}". Escrow released.`,
    targetView: 'dashboard',
    targetId: order.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function submitOrderReview(
  order: Order,
  reviewer: UserPublicProfile,
  rating: number,
  comment: string
) {
  const reviewId = `rev_${order.id}`.slice(0, 128);
  const sellerSnap = await getDoc(doc(db, 'users', order.sellerId));
  const sellerData = sellerSnap.data() as UserPublicProfile | undefined;

  const prevCount = sellerData?.reviewCount || 0;
  const prevAvg = sellerData?.avgRating || 0;
  const newCount = prevCount + 1;
  const newAvg = Number(((prevAvg * prevCount + rating) / newCount).toFixed(2));

  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', reviewId), {
    id: reviewId,
    orderId: order.id,
    gigId: order.gigId || '',
    reviewerId: reviewer.uid,
    reviewerName: reviewer.fullName.slice(0, 80),
    revieweeId: order.sellerId,
    rating: Math.max(1, Math.min(5, Math.trunc(rating))),
    comment: comment.trim().slice(0, 1500),
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'orders', order.id), {
    reviewedByBuyer: true,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', order.sellerId), {
    avgRating: newAvg,
    reviewCount: newCount,
    updatedAt: serverTimestamp(),
  });

  if (order.sourceType === 'gig' && order.gigId) {
    const gigSnap = await getDoc(doc(db, 'gigs', order.gigId));
    if (gigSnap.exists()) {
      const g = gigSnap.data() as Gig;
      const gCount = g.reviewCount + 1;
      const gAvg = Number(((g.avgRating * g.reviewCount + rating) / gCount).toFixed(2));
      batch.update(doc(db, 'gigs', order.gigId), {
        avgRating: gAvg,
        reviewCount: gCount,
        updatedAt: serverTimestamp(),
      });
    }
  }

  const notifId = genId('ntf');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: order.sellerId,
    type: 'review',
    title: `New ${rating}-Star Review`,
    body: `${reviewer.fullName} reviewed "${order.title.slice(0, 60)}".`,
    targetView: 'freelancer',
    targetId: order.sellerId,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

// ---------------------------------------------------------
// Messaging & Notifications
// ---------------------------------------------------------
export async function getOrCreateConversation(
  userA: UserPublicProfile,
  otherUid: string,
  otherName: string,
  context?: { projectId?: string; orderId?: string; contextTitle?: string }
): Promise<Conversation> {
  const [pA, pB] = [userA.uid, otherUid].sort();
  const nameA = pA === userA.uid ? userA.fullName : otherName;
  const nameB = pB === userA.uid ? userA.fullName : otherName;
  const convId = `conv_${pA.slice(0, 24)}_${pB.slice(0, 24)}`;

  const convRef = doc(db, 'conversations', convId);
  let existingConversation: Conversation | undefined;
  try {
    const existingConversations = await getDocs(
      query(
        collection(db, 'conversations'),
        where('participantA', '==', pA),
        where('participantB', '==', pB)
      )
    );
    existingConversation = existingConversations.docs[0]?.data() as Conversation | undefined;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'conversations');
  }
  if (existingConversation) {
    return existingConversation;
  }

  const newConv: Conversation = {
    id: convId,
    participantA: pA,
    participantB: pB,
    participantAName: nameA.slice(0, 80),
    participantBName: nameB.slice(0, 80),
    projectId: context?.projectId || '',
    orderId: context?.orderId || '',
    contextTitle: context?.contextTitle?.slice(0, 160) || '',
    lastMessage: 'Conversation started',
  };
  try {
    await setDoc(convRef, {
      ...newConv,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newConv;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export function subscribeConversations(uid: string, cb: (items: Conversation[]) => void) {
  const qA = query(collection(db, 'conversations'), where('participantA', '==', uid));
  const qB = query(collection(db, 'conversations'), where('participantB', '==', uid));

  let listA: Conversation[] = [];
  let listB: Conversation[] = [];

  const emit = () => {
    const merged = new Map<string, Conversation>();
    for (const c of [...listA, ...listB]) merged.set(c.id, c);
    const sorted = Array.from(merged.values()).sort(
      (a, b) => toMillis(b.lastMessageAt) - toMillis(a.lastMessageAt)
    );
    cb(sorted);
  };

  const unsubA = onSnapshot(
    qA,
    (snap) => {
      listA = snap.docs.map((d) => d.data() as Conversation);
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
  );
  const unsubB = onSnapshot(
    qB,
    (snap) => {
      listB = snap.docs.map((d) => d.data() as Conversation);
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
  );

  return () => {
    unsubA();
    unsubB();
  };
}

export function subscribeMessages(
  convId: string,
  uid: string,
  participantField: 'participantA' | 'participantB',
  cb: (items: Message[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(
    collection(db, 'conversations', convId, 'messages'),
    where(participantField, '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as Message)
        .sort((a, b) => {
          const aTime = a.createdAt ? toMillis(a.createdAt) : Number.MAX_SAFE_INTEGER;
          const bTime = b.createdAt ? toMillis(b.createdAt) : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        });
      cb(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `conversations/${convId}/messages`);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendConversationMessage(
  conv: Conversation,
  sender: UserPublicProfile,
  body: string,
  attachment?: { url: string; name: string }
) {
  const msgId = genId('msg');
  const notifId = genId('ntf');
  const recipientId = conv.participantA === sender.uid ? conv.participantB : conv.participantA;
  const trimmed = body.trim().slice(0, 3000) || (attachment ? `Sent attachment: ${attachment.name}` : '');

  const batch = writeBatch(db);
  batch.set(doc(db, 'conversations', conv.id, 'messages', msgId), {
    id: msgId,
    conversationId: conv.id,
    participantA: conv.participantA,
    participantB: conv.participantB,
    senderId: sender.uid,
    senderName: sender.fullName.slice(0, 80),
    body: trimmed,
    attachmentUrl: attachment?.url || '',
    attachmentName: attachment?.name || '',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'conversations', conv.id), {
    lastMessage: trimmed.slice(0, 300),
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    userId: recipientId,
    type: 'message',
    title: `Message from ${sender.fullName}`,
    body: trimmed.slice(0, 120),
    targetView: 'messages',
    targetId: conv.id,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${conv.id}/messages/${msgId}`);
  }
}

export function subscribeNotifications(uid: string, cb: (items: NotificationItem[]) => void) {
  const q = query(collection(db, 'notifications'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => cb(sortByCreatedDesc(snap.docs.map((d) => d.data() as NotificationItem))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );
}

export async function markNotificationRead(notifId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

// ---------------------------------------------------------
// Disputes, Reports & Admin Moderation
// ---------------------------------------------------------
export async function openOrderDispute(order: Order, openedById: string, reason: string) {
  const dispId = genId('dsp');
  const batch = writeBatch(db);
  batch.set(doc(db, 'disputes', dispId), {
    id: dispId,
    orderId: order.id,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    openedById,
    reason: reason.trim().slice(0, 2000),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'orders', order.id), {
    status: 'disputed',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `disputes/${dispId}`);
  }
}

export async function fileModerationReport(
  reporterId: string,
  targetType: 'gig' | 'project' | 'user',
  targetId: string,
  targetTitle: string,
  reason: string
) {
  const reportId = genId('rep');
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      reporterId,
      targetType,
      targetId,
      targetTitle: targetTitle.slice(0, 160),
      reason: reason.trim().slice(0, 1500),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchAdminSnapshot() {
  try {
    const [usersSnap, privSnap, gigsSnap, projSnap, ordersSnap, txSnap, dispSnap, repSnap] =
      await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'users_private')),
        getDocs(collection(db, 'gigs')),
        getDocs(collection(db, 'projects')),
        getDocs(collection(db, 'orders')),
        getDocs(collection(db, 'transactions')),
        getDocs(collection(db, 'disputes')),
        getDocs(collection(db, 'reports')),
      ]);

    const privMap = new Map<string, UserPrivateAccount>();
    privSnap.docs.forEach((d) => privMap.set(d.id, d.data() as UserPrivateAccount));

    return {
      users: usersSnap.docs.map((d) => ({
        profile: d.data() as UserPublicProfile,
        account: privMap.get(d.id),
      })),
      gigs: sortByCreatedDesc(gigsSnap.docs.map((d) => d.data() as Gig)),
      projects: sortByCreatedDesc(projSnap.docs.map((d) => d.data() as Project)),
      orders: sortByCreatedDesc(ordersSnap.docs.map((d) => d.data() as Order)),
      transactions: sortByCreatedDesc(txSnap.docs.map((d) => d.data() as Transaction)),
      disputes: sortByCreatedDesc(dispSnap.docs.map((d) => d.data() as Dispute)),
      reports: sortByCreatedDesc(repSnap.docs.map((d) => d.data() as Report)),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_snapshot');
  }
}

export async function adminToggleUserSuspend(uid: string, isSuspended: boolean) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      isSuspended,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminSetGigStatus(gigId: string, status: Gig['status']) {
  try {
    await updateDoc(doc(db, 'gigs', gigId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gigs/${gigId}`);
  }
}

export async function adminSetProjectStatus(projectId: string, status: Project['status']) {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function adminResolveDispute(
  dispute: Dispute,
  resolution: 'resolved_release' | 'resolved_refund' | 'dismissed',
  resolutionNote: string
) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'disputes', dispute.id), {
    status: resolution,
    resolutionNote: resolutionNote.trim().slice(0, 1500),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'orders', dispute.orderId), {
    status: resolution === 'resolved_refund' ? 'cancelled' : 'completed',
    paymentStatus: resolution === 'resolved_refund' ? 'refunded' : 'paid_verified',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `disputes/${dispute.id}`);
  }
}

export async function adminUpdateReport(
  reportId: string,
  status: Report['status'],
  adminNote: string
) {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: adminNote.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}
