import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Phone,
  Search,
  Check,
  CheckCheck,
  AlertCircle,
  Loader2,
  ChevronLeft,
  Sparkles,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Users,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket, playNotificationChime } from '../context/SocketContext';
import {
  fetchMyConversations,
  fetchMessages,
  sendMessage as apiSendMessage,
  markMessagesAsRead,
  getOrCreateConversation,
} from '../services/chatService';
import { fetchWorkers } from '../services/workerService';
import { getMyRequests } from '../services/requestService';

const CATEGORY_TABS = [
  { slug: 'all', name: 'All', icon: '👥' },
  { slug: 'electrician', name: 'Electrician', icon: '⚡' },
  { slug: 'plumber', name: 'Plumber', icon: '🔧' },
  { slug: 'ac-technician', name: 'AC Tech', icon: '❄️' },
  { slug: 'carpenter', name: 'Carpenter', icon: '🪚' },
  { slug: 'solar-technician', name: 'Solar', icon: '☀️' },
  { slug: 'painter', name: 'Painter', icon: '🎨' },
  { slug: 'mechanic', name: 'Mechanic', icon: '🔩' },
  { slug: 'appliance-repair', name: 'Appliance', icon: '📱' },
  { slug: 'mason-construction', name: 'Mason', icon: '🏗️' },
  { slug: 'cleaner', name: 'Cleaner', icon: '🧹' },
];

const CUSTOMER_SUGGESTED_CHIPS = [
  'Assalam-o-Alaikum! Kya aap available hain?',
  'Visit aur checking charges kitne hain?',
  'Mujhe urgent kaam theek karwana hai.',
  'Location share kar raha hoon, time confirm karein.',
  'Deal done! Kal subah 10 bajay confirmed hai.',
];

const WORKER_SUGGESTED_CHIPS = [
  'Walaikum Assalam! Ji main available hoon.',
  'Main 30 minute mein aapki location par pohanch jaunga.',
  'Baraye meharbani apna exact ghar ka pata aur phone share karein.',
  'Checking charges aur rate munasib honge, kaam tasalli se hoga.',
  'Shukriya! Booking confirmed hai, waqt par pohanch raha hoon.',
];

const MessagesPage = () => {
  const { user } = useAuth();
  const {
    socket,
    isConnected,
    isUserOnline,
    refreshUnreadCount,
    setActiveConversationId,
    soundEnabled,
    setSoundEnabled,
  } = useSocket();

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialConversationId = searchParams.get('conversationId');
  const initialWorkerId = searchParams.get('workerId');
  const initialRequestId = searchParams.get('requestId');

  const [sidebarTab, setSidebarTab] = useState('chats'); // 'chats' | 'workers' (or 'customers' for worker)
  const [conversations, setConversations] = useState([]);
  const [workersDirectory, setWorkersDirectory] = useState([]);
  const [bookingCustomers, setBookingCustomers] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [startingChatWith, setStartingChatWith] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('all');
  const [typingUser, setTypingUser] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'chat'

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingEmittedRef = useRef(false);

  const getOtherParticipant = useCallback(
    (conv) => {
      if (!conv?.participants?.length) return null;
      return (
        conv.participants.find((p) => p?._id?.toString() !== user?._id?.toString()) ||
        conv.participants[0]
      );
    },
    [user?._id]
  );

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUser]);

  // Clear active conversation tracking on unmount
  useEffect(() => {
    return () => {
      setActiveConversationId(null);
    };
  }, [setActiveConversationId]);

  // Load real conversations & real workers directory from backend
  useEffect(() => {
    let cancelled = false;

    const initMessaging = async () => {
      setLoadingConversations(true);
      try {
        const [convRes, workersRes, reqRes] = await Promise.all([
          fetchMyConversations().catch(() => ({ conversations: [] })),
          fetchWorkers().catch(() => ({ workers: [] })),
          user?.role === 'worker'
            ? getMyRequests().catch(() => ({ requests: [] }))
            : Promise.resolve({ requests: [] }),
        ]);

        if (cancelled) return;

        let loadedConvs = convRes?.conversations || [];
        const loadedWorkers = workersRes?.workers || [];
        setWorkersDirectory(loadedWorkers);

        if (user?.role === 'worker') {
          const seen = new Map();
          (reqRes?.requests || []).forEach((r) => {
            const cust = r.customerId;
            if (!cust?._id) return;
            const cid = cust._id.toString();
            if (!seen.has(cid)) {
              seen.set(cid, {
                ...cust,
                latestRequestId: r._id,
                latestServiceType: r.serviceType,
                latestStatus: r.status,
              });
            }
          });
          setBookingCustomers(Array.from(seen.values()));
        }

        // Determine if caller requested a specific worker chat (via query param or route state)
        const targetWorkerState = location.state?.targetWorker;
        const targetRecipientId =
          initialWorkerId ||
          targetWorkerState?.userId?._id ||
          targetWorkerState?._id;

        if (targetRecipientId && targetRecipientId.toString() !== user?._id?.toString()) {
          try {
            const createdRes = await getOrCreateConversation(
              targetRecipientId,
              initialRequestId || location.state?.serviceRequestId || null
            );
            if (!cancelled && createdRes?.conversation) {
              const targetConv = createdRes.conversation;
              loadedConvs = [
                targetConv,
                ...loadedConvs.filter((c) => c._id !== targetConv._id),
              ];
              setConversations(loadedConvs);
              setActiveConversation(targetConv);
              setMobileView('chat');
              setSidebarTab('chats');
              return;
            }
          } catch (err) {
            console.warn('Could not open target conversation:', err.message);
          }
        }

        setConversations(loadedConvs);

        if (initialConversationId) {
          const found = loadedConvs.find((c) => c._id === initialConversationId);
          if (found) {
            setActiveConversation(found);
            setMobileView('chat');
            return;
          }
        }

        if (loadedConvs.length > 0) {
          setActiveConversation(loadedConvs[0]);
          if (window.innerWidth >= 768) {
            setMobileView('chat');
          }
        } else if (user?.role === 'customer') {
          // Help new customers discover workers immediately if they have no chats yet
          setSidebarTab('workers');
        }
      } finally {
        if (!cancelled) {
          setLoadingConversations(false);
          refreshUnreadCount();
        }
      }
    };

    if (user?._id) {
      initMessaging();
    }

    return () => {
      cancelled = true;
    };
  }, [
    user?._id,
    user?.role,
    initialConversationId,
    initialWorkerId,
    initialRequestId,
    location.state,
    refreshUnreadCount,
  ]);

  // Load messages whenever activeConversation changes
  useEffect(() => {
    const convId = activeConversation?._id;
    setActiveConversationId(convId || null);
    setTypingUser(null);
    setSendError('');

    if (!convId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    const loadThread = async () => {
      setLoadingMessages(true);
      try {
        const res = await fetchMessages(convId);
        if (!cancelled) {
          setMessages(res?.messages || []);
          setConversations((prev) =>
            prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
          );
          refreshUnreadCount();
        }
      } catch (err) {
        if (!cancelled) {
          setSendError(err.message || 'Messages load karne mein masla pesh aya.');
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    };

    loadThread();

    return () => {
      cancelled = true;
    };
  }, [activeConversation?._id, refreshUnreadCount, setActiveConversationId]);

  // Socket.IO conversation room & real-time listeners
  useEffect(() => {
    if (!socket || !user?._id) return;

    const convId = activeConversation?._id;
    const joinActiveRoom = () => {
      if (convId) {
        socket.emit('join_conversation', convId);
      }
    };

    if (convId && isConnected) {
      joinActiveRoom();
    }
    socket.on('connect', joinActiveRoom);

    const handleReceiveMessage = (incomingMsg) => {
      if (!incomingMsg?._id) return;

      const senderId = (incomingMsg.senderId?._id || incomingMsg.senderId)?.toString();
      const isFromMe = senderId === user._id.toString();

      if (incomingMsg.conversationId === convId) {
        setMessages((prev) => {
          // Deduplicate by real _id or replace matching optimistic temp message
          if (prev.some((m) => m._id === incomingMsg._id)) return prev;
          const pendingIdx = prev.findIndex(
            (m) =>
              m._isPending &&
              m.text === incomingMsg.text &&
              (m.senderId?._id || m.senderId)?.toString() === senderId
          );
          if (pendingIdx !== -1) {
            const updated = [...prev];
            updated[pendingIdx] = incomingMsg;
            return updated;
          }
          return [...prev, incomingMsg];
        });

        setTypingUser(null);

        if (!isFromMe) {
          if (soundEnabled) playNotificationChime();
          markMessagesAsRead(convId)
            .then(() => refreshUnreadCount())
            .catch(() => {});
        }
      }

      // Update conversation list preview & sort most recent to top
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === incomingMsg.conversationId);
        if (!exists) {
          // Fetch full conversations list for newly initiated thread
          fetchMyConversations()
            .then((res) => {
              if (res?.conversations) setConversations(res.conversations);
            })
            .catch(() => {});
          return prev;
        }
        const updated = prev.map((c) =>
          c._id === incomingMsg.conversationId
            ? {
                ...c,
                lastMessage: incomingMsg.text,
                lastMessageAt: incomingMsg.createdAt || new Date().toISOString(),
                unreadCount:
                  incomingMsg.conversationId === convId || isFromMe
                    ? 0
                    : (c.unreadCount || 0) + 1,
              }
            : c
        );
        return updated.sort(
          (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
        );
      });
    };

    const handleNewNotification = ({ conversationId, message }) => {
      if (conversationId === convId) return;
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversationId);
        if (!exists) {
          fetchMyConversations()
            .then((res) => {
              if (res?.conversations) setConversations(res.conversations);
            })
            .catch(() => {});
          return prev;
        }
        const updated = prev.map((c) =>
          c._id === conversationId
            ? {
                ...c,
                lastMessage: message?.text || c.lastMessage,
                lastMessageAt: message?.createdAt || new Date().toISOString(),
                unreadCount: (c.unreadCount || 0) + 1,
              }
            : c
        );
        return updated.sort(
          (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
        );
      });
    };

    const handleConversationCreated = ({ conversation }) => {
      if (!conversation?._id) return;
      setConversations((prev) => {
        if (prev.some((c) => c._id === conversation._id)) return prev;
        return [conversation, ...prev];
      });
    };

    const handleUserTyping = ({ conversationId, userId, userName }) => {
      if (conversationId === convId && userId?.toString() !== user._id.toString()) {
        setTypingUser(userName || 'User');
      }
    };

    const handleUserStopTyping = ({ conversationId, userId }) => {
      if (conversationId === convId && userId?.toString() !== user._id.toString()) {
        setTypingUser(null);
      }
    };

    const handleMessagesRead = ({ conversationId, readBy }) => {
      if (conversationId === convId && readBy?.toString() !== user._id.toString()) {
        setMessages((prev) =>
          prev.map((m) => {
            const sId = (m.senderId?._id || m.senderId)?.toString();
            return sId === user._id.toString() ? { ...m, isRead: true } : m;
          })
        );
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('new_message_notification', handleNewNotification);
    socket.on('conversation_created', handleConversationCreated);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_stop_typing', handleUserStopTyping);
    socket.on('messages_read', handleMessagesRead);

    return () => {
      socket.off('connect', joinActiveRoom);
      if (convId) {
        socket.emit('leave_conversation', convId);
      }
      socket.off('receive_message', handleReceiveMessage);
      socket.off('new_message_notification', handleNewNotification);
      socket.off('conversation_created', handleConversationCreated);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_stop_typing', handleUserStopTyping);
      socket.off('messages_read', handleMessagesRead);
    };
  }, [socket, isConnected, activeConversation?._id, user?._id, soundEnabled, refreshUnreadCount]);

  // Typing input change handler with debounced stop_typing emit
  const handleInputChange = (e) => {
    const val = e.target.value;
    setNewMessageText(val);

    if (!socket || !activeConversation?._id || !user?._id) return;

    if (!isTypingEmittedRef.current && val.trim()) {
      isTypingEmittedRef.current = true;
      socket.emit('typing', {
        conversationId: activeConversation._id,
        userId: user._id,
        userName: user.name,
      });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingEmittedRef.current) {
        isTypingEmittedRef.current = false;
        socket.emit('stop_typing', {
          conversationId: activeConversation._id,
          userId: user._id,
        });
      }
    }, 1500);
  };

  // Start or open a real MongoDB conversation with any worker or booking customer
  const handleStartDirectChat = async (recipientId, serviceRequestId = null, loadingKey = null) => {
    if (!recipientId || recipientId.toString() === user?._id?.toString()) return;

    setStartingChatWith(loadingKey || recipientId);
    setSendError('');
    try {
      const res = await getOrCreateConversation(recipientId, serviceRequestId);
      if (res?.conversation) {
        const conv = res.conversation;
        setConversations((prev) => {
          const exists = prev.some((c) => c._id === conv._id);
          if (exists) return prev;
          return [conv, ...prev];
        });
        setActiveConversation(conv);
        setSidebarTab('chats');
        setMobileView('chat');
        setSearchParams({ conversationId: conv._id });
      }
    } catch (err) {
      setSendError(err.message || 'Chat shuru karne mein masla pesh aya.');
    } finally {
      setStartingChatWith(null);
    }
  };

  const handleStartWorkerChat = (worker) => {
    const recipientId = worker.userId?._id || worker._id;
    return handleStartDirectChat(recipientId, null, worker._id);
  };

  const handleSendMessage = async (e, directText = null) => {
    if (e) e.preventDefault();
    const textToSend = (directText !== null ? directText : newMessageText).trim();
    if (!textToSend || !activeConversation?._id || sending) return;

    setNewMessageText('');
    setSendError('');
    setSending(true);

    // Stop typing indicator immediately
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTypingEmittedRef.current && socket) {
      isTypingEmittedRef.current = false;
      socket.emit('stop_typing', {
        conversationId: activeConversation._id,
        userId: user?._id,
      });
    }

    const tempId = `temp-${Date.now()}`;
    const tempMsg = {
      _id: tempId,
      _isPending: true,
      conversationId: activeConversation._id,
      senderId: {
        _id: user?._id,
        name: user?.name,
        role: user?.role,
        profileImage: user?.profileImage,
      },
      text: textToSend,
      createdAt: new Date().toISOString(),
      isRead: false,
    };

    setMessages((prev) => [...prev, tempMsg]);

    try {
      const res = await apiSendMessage(activeConversation._id, textToSend);
      const savedMsg = res?.message;
      if (savedMsg) {
        setMessages((prev) => {
          // If socket already delivered the saved message, remove temp
          if (prev.some((m) => m._id === savedMsg._id)) {
            return prev.filter((m) => m._id !== tempId);
          }
          return prev.map((m) => (m._id === tempId ? savedMsg : m));
        });

        setConversations((prev) => {
          const updated = prev.map((c) =>
            c._id === activeConversation._id
              ? {
                  ...c,
                  lastMessage: savedMsg.text,
                  lastMessageAt: savedMsg.createdAt || new Date().toISOString(),
                  unreadCount: 0,
                }
              : c
          );
          return updated.sort(
            (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
          );
        });
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setNewMessageText(textToSend);
      setSendError(err.message || 'Paighaam bhejne mein masla aya. Dobara try karein.');
    } finally {
      setSending(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const other = getOtherParticipant(c);
    const matchesSearch =
      !searchTerm ||
      other?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      other?.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      other?.skillTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.lastMessage?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategoryTab === 'all' ||
      c.categorySlug?.toLowerCase() === selectedCategoryTab.toLowerCase() ||
      other?.category?.slug?.toLowerCase() === selectedCategoryTab.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  const filteredWorkers = workersDirectory.filter((w) => {
    if (w.userId?._id?.toString() === user?._id?.toString()) return false;
    const matchesSearch =
      !searchTerm ||
      w.userId?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.city?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.area?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.skillTitle?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategoryTab === 'all' ||
      w.category?.slug?.toLowerCase() === selectedCategoryTab.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  const filteredBookingCustomers = bookingCustomers.filter((c) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      c.name?.toLowerCase().includes(q) ||
      c.city?.toLowerCase().includes(q) ||
      c.area?.toLowerCase().includes(q) ||
      c.latestServiceType?.toLowerCase().includes(q)
    );
  });

  const isWorkerRole = user?.role === 'worker';
  const suggestedChips = isWorkerRole ? WORKER_SUGGESTED_CHIPS : CUSTOMER_SUGGESTED_CHIPS;
  const activeOtherUser = activeConversation ? getOtherParticipant(activeConversation) : null;
  const activeOtherOnline = isUserOnline(activeOtherUser?._id);
  const totalSidebarUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
      {/* Top Real-Time Messaging Status Header */}
      <div className="mb-3 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 rounded-2xl p-3.5 sm:p-4 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center flex-shrink-0 border border-white/20">
            <MessageSquare className="w-5 h-5 text-emerald-200" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black tracking-tight flex flex-wrap items-center gap-2">
              <span>Hunarmand Pakistan Real-Time Messaging</span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                  isConnected
                    ? 'bg-emerald-500/30 text-emerald-100 border-emerald-400/40'
                    : 'bg-amber-500/30 text-amber-100 border-amber-400/40'
                }`}
              >
                {isConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                <span>{isConnected ? 'Live Socket Connected' : 'Connecting...'}</span>
              </span>
            </h1>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              Customers aur Skilled Workers ke darmiyan foran live chat, typing status, online presence aur read receipts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition border border-white/15 cursor-pointer"
            title={soundEnabled ? 'Mute notification sound' : 'Enable notification sound'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
            <span>Sound {soundEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* MAIN SPLIT CHAT LAYOUT */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden h-[calc(100dvh-13rem)] min-h-[500px] max-h-[720px] flex flex-row relative">
        {/* LEFT SIDEBAR: CONVERSATIONS & WORKERS DIRECTORY */}
        <div
          className={`
            ${sidebarOpen ? 'md:flex' : 'md:hidden'}
            ${mobileView === 'list' ? 'flex' : 'hidden'}
            w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-slate-200 flex-col bg-slate-50 transition-all duration-200
          `}
        >
          {/* Sidebar Header & Mode Switcher */}
          <div className="p-3.5 sm:p-4 border-b border-slate-200 bg-white space-y-3 flex-shrink-0">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setSidebarTab('chats')}
                className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  sidebarTab === 'chats'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>My Chats ({conversations.length})</span>
                {totalSidebarUnread > 0 && (
                  <span className="px-1.5 py-0.2 bg-rose-600 text-white text-[10px] rounded-full font-extrabold">
                    {totalSidebarUnread}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSidebarTab('workers')}
                className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  sidebarTab === 'workers'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {isWorkerRole
                    ? `Customers (${bookingCustomers.length})`
                    : `Workers (${workersDirectory.length})`}
                </span>
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder={
                  sidebarTab === 'chats'
                    ? 'Naam, message ya shehar search karein...'
                    : isWorkerRole
                    ? 'Customer naam, shehar ya booking search karein...'
                    : 'Worker, skill ya shehar search karein...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>

            {/* Category Tabs (shown for worker directory / chats filtering) */}
            {(!isWorkerRole || sidebarTab === 'chats') && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {CATEGORY_TABS.map((tab) => {
                  const isActive = selectedCategoryTab === tab.slug;
                  return (
                    <button
                      key={tab.slug}
                      type="button"
                      onClick={() => setSelectedCategoryTab(tab.slug)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition whitespace-nowrap cursor-pointer flex-shrink-0 ${
                        isActive
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      <span>{tab.icon}</span>
                      <span>{tab.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sidebar List Area */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingConversations ? (
              <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                <span>Conversations load ho rahi hain...</span>
              </div>
            ) : sidebarTab === 'chats' ? (
              filteredConversations.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">
                    Abhi tak koi conversation shuru nahi hui.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedCategoryTab('all');
                      setSidebarTab('workers');
                    }}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    {isWorkerRole
                      ? 'Booking Customers Dekhein →'
                      : 'Skilled Workers Talash Karein →'}
                  </button>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const other = getOtherParticipant(conv);
                  const isSelected = activeConversation?._id === conv._id;
                  const online = isUserOnline(other?._id);

                  return (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => {
                        setActiveConversation(conv);
                        setMobileView('chat');
                        setSearchParams({ conversationId: conv._id });
                      }}
                      className={`w-full p-3.5 text-left transition flex items-start gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/90 border-l-4 border-emerald-700'
                          : 'hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="relative flex-shrink-0">
                        <img
                          src={
                            other?.profileImage ||
                            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80'
                          }
                          alt={other?.name}
                          className="w-11 h-11 rounded-2xl object-cover border border-slate-200 shadow-xs"
                        />
                        <span
                          className={`w-3 h-3 border-2 border-white rounded-full absolute -bottom-0.5 -right-0.5 ${
                            online ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                          title={online ? 'Online' : 'Offline'}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {other?.name || 'User'}
                          </h4>
                          <span className="text-[10px] text-slate-400 flex-shrink-0">
                            {conv.lastMessageAt
                              ? new Date(conv.lastMessageAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 mb-1 text-[10px] text-slate-500">
                          <span className="font-bold text-emerald-800 bg-emerald-100/70 px-1.5 py-0.2 rounded truncate max-w-[140px] capitalize">
                            {other?.skillTitle || other?.role || 'User'}
                          </span>
                          {other?.city && <span className="truncate">• {other.city}</span>}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-xs truncate ${
                              conv.unreadCount > 0
                                ? 'font-bold text-slate-900'
                                : 'text-slate-500 font-normal'
                            }`}
                          >
                            {conv.lastMessage || 'New conversation'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 bg-emerald-700 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center flex-shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )
            ) : isWorkerRole ? (
              filteredBookingCustomers.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    Abhi kisi customer ki service booking mojood nahi hai.
                  </p>
                  <Link
                    to="/worker/dashboard"
                    className="inline-block text-xs font-bold text-emerald-700 hover:underline"
                  >
                    Worker Dashboard Dekhein →
                  </Link>
                </div>
              ) : (
                filteredBookingCustomers.map((cust) => {
                  const online = isUserOnline(cust._id);
                  const isStarting = startingChatWith === cust._id;

                  return (
                    <button
                      key={cust._id}
                      type="button"
                      disabled={isStarting}
                      onClick={() =>
                        handleStartDirectChat(cust._id, cust.latestRequestId, cust._id)
                      }
                      className="w-full p-3.5 text-left transition flex items-center gap-3 hover:bg-emerald-50/60 cursor-pointer disabled:opacity-60"
                    >
                      <div className="relative flex-shrink-0">
                        <img
                          src={
                            cust.profileImage ||
                            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80'
                          }
                          alt={cust.name}
                          className="w-11 h-11 rounded-2xl object-cover border border-slate-200"
                        />
                        <span
                          className={`w-3 h-3 border-2 border-white rounded-full absolute -bottom-0.5 -right-0.5 ${
                            online ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {cust.name || 'Customer'}
                          </h4>
                          <span className="text-[10px] font-bold uppercase text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded flex-shrink-0">
                            {cust.latestStatus?.replace('_', ' ') || 'Booking'}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-emerald-800 truncate">
                          {cust.latestServiceType || 'Service Request'}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {cust.area ? `${cust.area}, ` : ''}
                          {cust.city || 'Pakistan'}
                        </p>
                      </div>

                      {isStarting ? (
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-700 flex-shrink-0" />
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex-shrink-0">
                          Chat →
                        </span>
                      )}
                    </button>
                  );
                })
              )
            ) : filteredWorkers.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs text-slate-500">Koi worker nahi mila.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedCategoryTab('all');
                  }}
                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Filters Reset Karein →
                </button>
              </div>
            ) : (
              filteredWorkers.map((w) => {
                const wUser = w.userId;
                const online = isUserOnline(wUser?._id);
                const isStarting = startingChatWith === w._id;

                return (
                  <button
                    key={w._id}
                    type="button"
                    disabled={isStarting}
                    onClick={() => handleStartWorkerChat(w)}
                    className="w-full p-3.5 text-left transition flex items-center gap-3 hover:bg-emerald-50/60 cursor-pointer disabled:opacity-60"
                  >
                    <div className="relative flex-shrink-0">
                      <img
                        src={
                          wUser?.profileImage ||
                          'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?auto=format&fit=crop&w=300&q=80'
                        }
                        alt={wUser?.name}
                        className="w-11 h-11 rounded-2xl object-cover border border-slate-200"
                      />
                      <span
                        className={`w-3 h-3 border-2 border-white rounded-full absolute -bottom-0.5 -right-0.5 ${
                          online ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-900 truncate">
                          {wUser?.name || 'Skilled Worker'}
                        </h4>
                        <span className="text-[10px] font-bold text-emerald-700 flex-shrink-0">
                          Rs. {w.startingPrice}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-emerald-800 truncate">
                        {w.category?.icon} {w.skillTitle || w.category?.name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {w.area ? `${w.area}, ` : ''}
                        {w.city}
                      </p>
                    </div>

                    {isStarting ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-700 flex-shrink-0" />
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex-shrink-0">
                        Chat →
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: ACTIVE REAL-TIME CHAT THREAD */}
        {activeConversation && activeOtherUser ? (
          <div
            className={`
              ${mobileView === 'chat' ? 'flex' : 'hidden'}
              md:flex flex-1 min-w-0 flex-col bg-slate-50/50 relative
            `}
          >
            {/* Active Chat Header */}
            <div className="p-3.5 sm:p-4 bg-white border-b border-slate-200 shadow-xs flex items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className="md:hidden p-2 -ml-1 text-slate-700 hover:text-emerald-800 hover:bg-slate-100 rounded-xl transition flex items-center gap-1 cursor-pointer flex-shrink-0"
                >
                  <ChevronLeft className="w-5 h-5 text-emerald-700" />
                  <span className="text-xs font-bold text-slate-800">Chats</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="hidden md:flex p-2 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-xl transition items-center gap-1 cursor-pointer flex-shrink-0"
                  title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
                >
                  <ChevronLeft
                    className={`w-4 h-4 transition-transform duration-200 ${
                      sidebarOpen ? '' : 'rotate-180'
                    }`}
                  />
                  <span className="text-xs font-medium text-slate-600">
                    {sidebarOpen ? 'Hide' : 'Chats'}
                  </span>
                </button>

                <div className="relative flex-shrink-0">
                  <img
                    src={
                      activeOtherUser?.profileImage ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80'
                    }
                    alt={activeOtherUser?.name}
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-cover border border-slate-200 shadow-xs"
                  />
                  <span
                    className={`w-3 h-3 border-2 border-white rounded-full absolute -bottom-0.5 -right-0.5 ${
                      activeOtherOnline ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900 leading-tight truncate">
                      {activeOtherUser?.name}
                    </h3>
                    {activeOtherUser?.verificationStatus === 'verified' && (
                      <ShieldCheck
                        className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0"
                        title="Verified Worker"
                      />
                    )}
                    {activeOtherUser?.startingPrice && (
                      <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded flex-shrink-0">
                        Rs. {activeOtherUser.startingPrice}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 truncate">
                    {typingUser ? (
                      <span className="text-emerald-700 font-bold italic">
                        {typingUser} likh rahe hain...
                      </span>
                    ) : (
                      <span
                        className={`font-bold flex-shrink-0 ${
                          activeOtherOnline ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        ● {activeOtherOnline ? 'Online' : 'Offline'}
                      </span>
                    )}
                    {activeOtherUser?.skillTitle && (
                      <span className="hidden sm:inline font-medium truncate">
                        • {activeOtherUser.skillTitle}
                      </span>
                    )}
                    {activeOtherUser?.city && (
                      <span className="truncate">• {activeOtherUser.city}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {activeConversation.serviceRequestId && (
                  <span className="hidden lg:inline-flex items-center gap-1 text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-xl">
                    <Briefcase className="w-3 h-3" />
                    <span>{activeConversation.serviceRequestId.serviceType}</span>
                  </span>
                )}

                {activeOtherUser?.phone && (
                  <a
                    href={`tel:${activeOtherUser.phone}`}
                    className="p-2 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-xl transition"
                    title={`Call direct: ${activeOtherUser.phone}`}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}

                {(activeConversation.workerProfileId || activeOtherUser?.role === 'worker') && (
                  <Link
                    to={`/workers/${activeConversation.workerProfileId || activeOtherUser?._id}`}
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition shadow-sm whitespace-nowrap"
                  >
                    Hire / Profile
                  </Link>
                )}
              </div>
            </div>

            {/* Error Alert */}
            {sendError && (
              <div className="mx-4 mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{sendError}</span>
              </div>
            )}

            {/* Messages Stream */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-3.5">
              {loadingMessages ? (
                <div className="flex items-center justify-center h-full text-xs text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                  <span>Messages load ho rahe hain...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-2">
                  <MessageSquare className="w-10 h-10 text-slate-300" />
                  <h4 className="text-sm font-bold text-slate-700">
                    {activeOtherUser?.name} ke sath guftagu shuru karein
                  </h4>
                  <p className="text-xs text-slate-500 max-w-xs">
                    Neeche diye gaye quick chips par click karein ya apna paighaam likh kar real-time send karein.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const senderId = (msg.senderId?._id || msg.senderId)?.toString();
                  const isMe = senderId === user?._id?.toString();

                  return (
                    <div
                      key={msg._id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-md px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                          isMe
                            ? 'bg-emerald-700 text-white rounded-br-xs shadow-emerald-700/10'
                            : 'bg-white text-slate-800 rounded-bl-xs border border-slate-200/90'
                        } ${msg._isPending ? 'opacity-80' : ''}`}
                      >
                        {!isMe && (
                          <div className="text-[10px] font-extrabold text-emerald-800 mb-0.5">
                            {msg.senderId?.name || activeOtherUser?.name}
                          </div>
                        )}
                        <p className="font-medium whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1 px-1">
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMe &&
                          (msg._isPending ? (
                            <Check className="w-3 h-3 text-slate-400" />
                          ) : (
                            <CheckCheck
                              className={`w-3.5 h-3.5 ${
                                msg.isRead ? 'text-emerald-600' : 'text-slate-400'
                              }`}
                              title={msg.isRead ? 'Read' : 'Delivered'}
                            />
                          ))}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live Typing Indicator */}
              {typingUser && (
                <div className="flex items-center gap-2 text-xs text-slate-600 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs w-fit animate-fadeIn">
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="w-2 h-2 rounded-full bg-emerald-600 animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                  <span className="font-medium italic text-[11px]">
                    {typingUser} likh rahe hain...
                  </span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompt Suggestion Chips */}
            <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 flex-shrink-0">
                <Sparkles className="w-3 h-3 text-amber-500" />
                Quick Ask:
              </span>
              {suggestedChips.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(null, chip)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-100 hover:text-emerald-900 border border-slate-200 text-slate-700 rounded-lg text-[11px] font-medium whitespace-nowrap transition cursor-pointer flex-shrink-0"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Message Input Bar */}
            <form
              onSubmit={(e) => handleSendMessage(e)}
              className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-3 flex-shrink-0"
            >
              <input
                type="text"
                placeholder="Apna paighaam likhein..."
                value={newMessageText}
                onChange={handleInputChange}
                className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:border-emerald-700 font-medium"
              />

              <button
                type="submit"
                disabled={!newMessageText.trim() || sending}
                className="p-3 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-2xl transition shadow-md shadow-emerald-700/20 cursor-pointer flex items-center justify-center flex-shrink-0"
                title="Paighaam bhaijein"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        ) : (
          <div
            className={`
              ${mobileView === 'chat' ? 'flex' : 'hidden'}
              md:flex flex-1 min-w-0 flex-col items-center justify-center p-8 text-center text-slate-400 space-y-3
            `}
          >
            <MessageSquare className="w-12 h-12 text-slate-300" />
            <h3 className="text-base font-bold text-slate-700">Koi Chat Muntakhib Nahi</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              {isWorkerRole
                ? 'Bayen janib "My Chats" ya "Customers" tab se kisi bhi customer ko select kar ke real-time messaging shuru karein.'
                : 'Bayen janib "My Chats" ya "Workers" tab se kisi bhi shakhs ko select kar ke real-time messaging shuru karein.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSidebarTab('workers');
                setMobileView('list');
              }}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {isWorkerRole ? 'View Booking Customers' : 'Browse Workers to Chat'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MessagesPage;
