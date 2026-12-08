import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, AppView } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { OnboardingModal } from './components/OnboardingModal';
import { RazorpayCheckoutModal } from './components/RazorpayCheckoutModal';
import { MarketplaceHome } from './components/MarketplaceHome';
import { GigsExplorer } from './components/GigsExplorer';
import { GigDetailView } from './components/GigDetailView';
import { GigFormModal } from './components/GigFormModal';
import { ProjectsExplorer } from './components/ProjectsExplorer';
import { ProjectFormModal } from './components/ProjectFormModal';
import { FreelancersDirectory } from './components/FreelancersDirectory';
import { FreelancerProfileView } from './components/FreelancerProfileView';
import { MessagesCenter } from './components/MessagesCenter';
import { WorkspaceDashboard } from './components/WorkspaceDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { OUTPACE_EASE } from './components/MotionPrimitives';
import { useRealtimeSocket } from './hooks/useRealtimeSocket';
import {
  subscribeBuyerOrders,
  subscribeBuyerProjects,
  subscribeConversations,
  subscribeFreelancers,
  subscribeIncomingInvitations,
  subscribeMyGigs,
  subscribeNotifications,
  subscribeOpenProjects,
  subscribePublishedGigs,
  subscribeSellerOrders,
} from './lib/marketplaceService';
import {
  Conversation,
  Gig,
  NotificationItem,
  Order,
  Project,
  ProjectInvitation,
  UserPublicProfile,
} from './types/marketplace';

function GigCampusShell() {
  const { firebaseUser, profile, loading } = useAuth();
  const { onlineUserIds, typingByRoom, joinRoom, leaveRoom, sendTyping, pingUser } =
    useRealtimeSocket();

  const [activeView, setActiveView] = useState<AppView>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Public Marketplace State
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [freelancers, setFreelancers] = useState<UserPublicProfile[]>([]);

  // User-scoped Real-Time State
  const [myGigs, setMyGigs] = useState<Gig[]>([]);
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [invitations, setInvitations] = useState<ProjectInvitation[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // View Selection & Modals
  const [gigSearchQuery, setGigSearchQuery] = useState('');
  const [gigCategoryFilter, setGigCategoryFilter] = useState('');
  const [selectedGigId, setSelectedGigId] = useState<string | null>(null);
  const [selectedFreelancerUid, setSelectedFreelancerUid] = useState<string | null>(null);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);

  const [gigFormOpen, setGigFormOpen] = useState(false);
  const [editingGig, setEditingGig] = useState<Gig | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [checkoutOrder, setCheckoutOrder] = useState<Order | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeView, selectedGigId, selectedFreelancerUid]);

  // Subscribe to public marketplace collections
  useEffect(() => {
    const unsubGigs = subscribePublishedGigs(setGigs);
    const unsubProj = subscribeOpenProjects(setProjects);
    const unsubFreelancers = subscribeFreelancers(setFreelancers);
    return () => {
      unsubGigs();
      unsubProj();
      unsubFreelancers();
    };
  }, []);

  // Subscribe to authenticated user collections
  useEffect(() => {
    if (!firebaseUser) {
      setMyGigs([]);
      setMyProjects([]);
      setBuyerOrders([]);
      setSellerOrders([]);
      setInvitations([]);
      setConversations([]);
      setNotifications([]);
      return;
    }
    const uid = firebaseUser.uid;
    const unsubs = [
      subscribeMyGigs(uid, setMyGigs),
      subscribeBuyerProjects(uid, setMyProjects),
      subscribeBuyerOrders(uid, setBuyerOrders),
      subscribeSellerOrders(uid, setSellerOrders),
      subscribeIncomingInvitations(uid, setInvitations),
      subscribeConversations(uid, setConversations),
      subscribeNotifications(uid, setNotifications),
    ];
    return () => unsubs.forEach((u) => u());
  }, [firebaseUser]);

  const needsOnboarding = Boolean(
    !loading && firebaseUser && profile && !profile.onboardingComplete
  );

  const requireSignedInAction = (action: () => void) => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    action();
  };

  const selectedGig =
    gigs.find((g) => g.id === selectedGigId) ||
    myGigs.find((g) => g.id === selectedGigId) ||
    null;

  const selectedFreelancer =
    selectedFreelancerUid === profile?.uid
      ? profile
      : freelancers.find((f) => f.uid === selectedFreelancerUid) || null;

  const unreadCount =
    notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        onOpenAuth={() => setAuthModalOpen(true)}
        unreadCount={unreadCount}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeView}-${selectedGigId || ''}-${selectedFreelancerUid || ''}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: OUTPACE_EASE }}
          >
        {activeView === 'home' && (
          <MarketplaceHome
            gigs={gigs}
            projects={projects}
            onSearchGigs={(query, cat) => {
              setGigSearchQuery(query);
              setGigCategoryFilter(cat || '');
              setActiveView('gigs');
            }}
            onSelectGig={(gig) => {
              setSelectedGigId(gig.id);
              setActiveView('gig-detail');
            }}
            onNavigate={setActiveView}
            onOpenCreateGig={() =>
              requireSignedInAction(() => {
                setEditingGig(null);
                setGigFormOpen(true);
              })
            }
            onOpenCreateProject={() =>
              requireSignedInAction(() => setProjectFormOpen(true))
            }
          />
        )}

        {activeView === 'gigs' && (
          <GigsExplorer
            gigs={gigs}
            initialQuery={gigSearchQuery}
            initialCategory={gigCategoryFilter}
            onSelectGig={(gig) => {
              setSelectedGigId(gig.id);
              setActiveView('gig-detail');
            }}
            onOpenCreateGig={() =>
              requireSignedInAction(() => {
                setEditingGig(null);
                setGigFormOpen(true);
              })
            }
          />
        )}

        {activeView === 'gig-detail' && selectedGig && (
          <GigDetailView
            gig={selectedGig}
            onBack={() => setActiveView('gigs')}
            onOpenAuth={() => setAuthModalOpen(true)}
            onViewSellerProfile={(uid) => {
              setSelectedFreelancerUid(uid);
              setActiveView('freelancer-profile');
            }}
            onOpenConversation={(convId) => {
              setSelectedConvId(convId);
              setActiveView('messages');
            }}
            onCheckoutOrder={(order) => setCheckoutOrder(order)}
          />
        )}

        {activeView === 'projects' && (
          <ProjectsExplorer
            projects={projects}
            onOpenCreateProject={() =>
              requireSignedInAction(() => setProjectFormOpen(true))
            }
            onOpenAuth={() => setAuthModalOpen(true)}
            onCheckoutOrder={(order) => setCheckoutOrder(order)}
            onOpenConversation={(convId) => {
              setSelectedConvId(convId);
              setActiveView('messages');
            }}
            onViewProfile={(uid) => {
              setSelectedFreelancerUid(uid);
              setActiveView('freelancer-profile');
            }}
          />
        )}

        {activeView === 'freelancers' && (
          <FreelancersDirectory
            freelancers={freelancers}
            onlineUserIds={onlineUserIds}
            onSelectFreelancer={(uid) => {
              setSelectedFreelancerUid(uid);
              setActiveView('freelancer-profile');
            }}
          />
        )}

        {activeView === 'freelancer-profile' && selectedFreelancer && (
          <FreelancerProfileView
            student={selectedFreelancer}
            studentGigs={gigs.filter((g) => g.sellerId === selectedFreelancer.uid)}
            myOpenProjects={myProjects.filter((p) => p.status === 'open')}
            isOnline={onlineUserIds.includes(selectedFreelancer.uid)}
            onBack={() => setActiveView('freelancers')}
            onSelectGig={(gig) => {
              setSelectedGigId(gig.id);
              setActiveView('gig-detail');
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenConversation={(convId) => {
              setSelectedConvId(convId);
              setActiveView('messages');
            }}
          />
        )}

        {activeView === 'messages' && (
          <MessagesCenter
            conversations={conversations}
            notifications={notifications}
            initialConvId={selectedConvId}
            onlineUserIds={onlineUserIds}
            typingByRoom={typingByRoom}
            onJoinRoom={joinRoom}
            onLeaveRoom={leaveRoom}
            onSendTyping={sendTyping}
            onPingUser={pingUser}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeView === 'dashboard' && (
          <WorkspaceDashboard
            buyerOrders={buyerOrders}
            sellerOrders={sellerOrders}
            myGigs={myGigs}
            myProjects={myProjects}
            invitations={invitations}
            onOpenCreateGig={() => {
              setEditingGig(null);
              setGigFormOpen(true);
            }}
            onEditGig={(gig) => {
              setEditingGig(gig);
              setGigFormOpen(true);
            }}
            onOpenCreateProject={() => setProjectFormOpen(true)}
            onCheckoutOrder={(order) => setCheckoutOrder(order)}
            onNavigateProjects={() => setActiveView('projects')}
            onViewOwnProfile={() => {
              if (profile) {
                setSelectedFreelancerUid(profile.uid);
                setActiveView('freelancer-profile');
              }
            }}
            onOpenConversation={(convId) => {
              setSelectedConvId(convId);
              setActiveView('messages');
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeView === 'admin' && <AdminDashboard />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="font-display font-bold text-slate-900">GigCampus</div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('gigs')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Browse Gigs
            </button>
            <button
              type="button"
              onClick={() => setActiveView('projects')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Custom Projects
            </button>
            <button
              type="button"
              onClick={() => setActiveView('freelancers')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Student Talent
            </button>
          </div>
          <div>© {new Date().getFullYear()} GigCampus · Student Freelance Marketplace</div>
        </div>
      </footer>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <OnboardingModal isOpen={needsOnboarding} onComplete={() => setActiveView('dashboard')} />

      <GigFormModal
        isOpen={gigFormOpen}
        editingGig={editingGig}
        onClose={() => {
          setGigFormOpen(false);
          setEditingGig(null);
        }}
        onSaved={() => setActiveView('dashboard')}
      />

      <ProjectFormModal
        isOpen={projectFormOpen}
        onClose={() => setProjectFormOpen(false)}
        onCreated={() => setActiveView('projects')}
      />

      <RazorpayCheckoutModal
        order={checkoutOrder}
        onClose={() => setCheckoutOrder(null)}
        onSuccess={() => {
          setCheckoutOrder(null);
          setActiveView('dashboard');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <GigCampusShell />
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
