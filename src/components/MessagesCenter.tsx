import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Send, Paperclip, Bell, MessageSquare, Check, ExternalLink } from 'lucide-react';
import { OUTPACE_EASE } from './MotionPrimitives';
import { Conversation, Message, NotificationItem } from '../types/marketplace';
import { useAuth } from '../context/AuthContext';
import {
  markNotificationRead,
  sanitizeUrl,
  sendConversationMessage,
  subscribeMessages,
  uploadFileToServer,
} from '../lib/marketplaceService';

interface MessagesCenterProps {
  conversations: Conversation[];
  notifications: NotificationItem[];
  initialConvId: string | null;
  onlineUserIds: string[];
  typingByRoom: Record<string, string | null>;
  onJoinRoom: (roomId: string) => void;
  onLeaveRoom: (roomId: string) => void;
  onSendTyping: (roomId: string, isTyping: boolean) => void;
  onPingUser: (targetUid: string, kind: string) => void;
  onOpenAuth: () => void;
}

export function MessagesCenter({
  conversations,
  notifications,
  initialConvId,
  onlineUserIds,
  typingByRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendTyping,
  onPingUser,
  onOpenAuth,
}: MessagesCenterProps) {
  const { firebaseUser, profile } = useAuth();
  const [tab, setTab] = useState<'chats' | 'notifications'>('chats');
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConvId || conversations[0]?.id || null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialConvId) {
      setActiveConvId(initialConvId);
      setTab('chats');
    }
  }, [initialConvId]);

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;

  useEffect(() => {
    if (!activeConv || !firebaseUser) {
      setMessages([]);
      setLoadError(null);
      return;
    }
    const uid = firebaseUser.uid;
    const participantField =
      activeConv.participantA === uid ? 'participantA' : 'participantB';
    onJoinRoom(activeConv.id);
    setLoadError(null);
    const unsub = subscribeMessages(
      activeConv.id,
      uid,
      participantField,
      setMessages,
      (err) => setLoadError(err.message)
    );
    return () => {
      onLeaveRoom(activeConv.id);
      unsub();
    };
  }, [activeConv?.id, activeConv?.participantA, firebaseUser?.uid, onJoinRoom, onLeaveRoom]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <MessageSquare className="w-10 h-10 text-emerald-600 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Sign in to access Messages &amp; Notifications
        </h1>
        <p className="text-sm text-slate-600">
          Communicate in real time with student freelancers and clients, share deliverables, and
          track order updates.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await uploadFileToServer(file);
      setAttachment(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!firebaseUser.emailVerified) {
      setError('Verify your email address before sending messages.');
      return;
    }
    if (!draft.trim() && !attachment) return;

    setSending(true);
    setError(null);
    try {
      await sendConversationMessage(activeConv, profile, draft, attachment || undefined);
      const otherUid =
        activeConv.participantA === profile.uid
          ? activeConv.participantB
          : activeConv.participantA;
      onSendTyping(activeConv.id, false);
      onPingUser(otherUid, 'message');
      setDraft('');
      setAttachment(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Inbox &amp; Real-Time Updates
          </h1>
          <p className="text-sm text-slate-600">
            Direct buyer-seller conversations, attachments, and order notifications.
          </p>
        </div>

        <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('chats')}
            className={`relative px-4 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'chats' ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab === 'chats' && (
              <motion.span
                layoutId="msg-tab-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 bg-white rounded-md shadow-xs"
              />
            )}
            <MessageSquare className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Conversations ({conversations.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`relative px-4 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'notifications' ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab === 'notifications' && (
              <motion.span
                layoutId="msg-tab-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 bg-white rounded-md shadow-xs"
              />
            )}
            <Bell className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Notifications ({unreadNotifs})</span>
          </button>
        </div>
      </div>

      {tab === 'notifications' ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No notifications yet. Activity on proposals, orders, and messages will appear here.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-center justify-between gap-4 ${
                  n.isRead ? 'bg-white' : 'bg-emerald-50/40'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <div className="text-xs text-slate-600">{n.body}</div>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 border border-slate-300 bg-white text-xs font-semibold text-slate-700 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
          {/* Left Thread List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 divide-y divide-slate-100 overflow-y-auto max-h-[540px]">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No conversations yet. Message a student freelancer from any gig or talent profile.
              </div>
            ) : (
              conversations.map((conv) => {
                const otherUid =
                  conv.participantA === profile.uid ? conv.participantB : conv.participantA;
                const otherName =
                  conv.participantA === profile.uid
                    ? conv.participantBName
                    : conv.participantAName;
                const isOnline = onlineUserIds.includes(otherUid);
                const selected = conv.id === activeConv?.id;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      selected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {otherName}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          isOnline ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    {conv.contextTitle && (
                      <div className="text-[11px] text-emerald-700 truncate mt-0.5">
                        {conv.contextTitle}
                      </div>
                    )}
                    <div className="text-xs text-slate-500 truncate mt-1">{conv.lastMessage}</div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Chat Window */}
          <div className="md:col-span-8 flex flex-col justify-between">
            {!activeConv ? (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
                Select a conversation to start messaging.
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-display font-bold text-sm text-slate-900">
                      {activeConv.participantA === profile.uid
                        ? activeConv.participantBName
                        : activeConv.participantAName}
                    </div>
                    {activeConv.contextTitle && (
                      <div className="text-xs text-slate-500">{activeConv.contextTitle}</div>
                    )}
                  </div>
                  {typingByRoom[activeConv.id] &&
                    typingByRoom[activeConv.id] !== profile.uid && (
                      <span className="text-xs text-emerald-700 font-medium">Typing...</span>
                    )}
                </div>

                <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-slate-50">
                  {loadError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      Could not load messages: {loadError}
                    </div>
                  )}
                  {messages.map((m) => {
                    const mine = m.senderId === profile.uid;
                    const safeAttachment = sanitizeUrl(m.attachmentUrl);
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: OUTPACE_EASE }}
                        className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm space-y-1.5 ${
                            mine
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-900'
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words">{m.body}</div>
                          {safeAttachment && (
                            <a
                              href={safeAttachment}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 text-xs underline ${
                                mine ? 'text-emerald-100' : 'text-emerald-700'
                              }`}
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{m.attachmentName || 'View Attachment'}</span>
                            </a>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                  <div ref={endRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-4 border-t border-slate-200 bg-white space-y-2"
                >
                  {error && <div className="text-xs text-red-600">{error}</div>}
                  {attachment && (
                    <div className="text-xs text-emerald-700 flex items-center justify-between bg-emerald-50 px-3 py-1.5 rounded-lg">
                      <span>Attached: {attachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label
                      title="Attach file"
                      className="p-2.5 border border-slate-300 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer shrink-0"
                    >
                      <Paperclip className="w-4 h-4" />
                      <input type="file" onChange={handleUploadAttachment} className="hidden" />
                    </label>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        onSendTyping(activeConv.id, e.target.value.length > 0);
                      }}
                      placeholder={
                        uploading ? 'Uploading attachment...' : 'Write a message...'
                      }
                      className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={sending || uploading}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
