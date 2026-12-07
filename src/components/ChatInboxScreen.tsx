import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Send,
  ChevronRight,
  Search,
  Bell,
  MessageSquare,
  FileText,
  Sparkles,
  Radio,
  Plus,
} from 'lucide-react';

interface DirectMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  time: string;
  isMe: boolean;
}

const DM_STORAGE_KEY = 'auravoice_dm_messages_v1';

export const ChatInboxScreen: React.FC = () => {
  const {
    users,
    rooms,
    currentUser,
    transactions,
    setViewingProfileUser,
    setActiveModal,
    joinRoom,
  } = useApp();
  const [selectedUserId, setSelectedUserId] = useState<string | null>('system');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [activeSubMode, setActiveSubMode] = useState<'chats' | 'records'>('chats');
  const [recordsFilter, setRecordsFilter] = useState<'all' | 'lucky_win' | 'recharge' | 'gift'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyInput, setReplyInput] = useState('');

  const [messagesByPeer, setMessagesByPeer] = useState<Record<string, DirectMessage[]>>(() => {
    try {
      const saved = localStorage.getItem(DM_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(DM_STORAGE_KEY, JSON.stringify(messagesByPeer));
    } catch {
      // ignore
    }
  }, [messagesByPeer]);

  const realPeers = users.filter((u) => u.id !== currentUser.id);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredPeers = realPeers.filter(
    (u) =>
      !normalizedSearch ||
      u.displayName.toLowerCase().includes(normalizedSearch) ||
      u.userCode.includes(normalizedSearch)
  );

  const myOwnedRoom = rooms.find((r) => r.ownerId === currentUser.id);

  const mySystemAlerts = transactions.filter((tx) => tx.userId === currentUser.id);
  const filteredRecords = mySystemAlerts.filter((tx) => {
    if (recordsFilter === 'all') return true;
    return tx.type === recordsFilter;
  });

  const selectedPeer =
    selectedUserId && selectedUserId !== 'system'
      ? realPeers.find((u) => u.id === selectedUserId) || null
      : null;

  const activeConversationMessages = selectedUserId ? messagesByPeer[selectedUserId] || [] : [];

  const openThread = (id: string) => {
    setSelectedUserId(id);
    setMobileShowDetail(true);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInput.trim() || !selectedUserId || selectedUserId === 'system') return;

    const newMsg: DirectMessage = {
      id: `dm_${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.displayName,
      text: replyInput.trim(),
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      isMe: true,
    };

    setMessagesByPeer((prev) => ({
      ...prev,
      [selectedUserId]: [...(prev[selectedUserId] || []), newMsg],
    }));
    setReplyInput('');
  };

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#111214] text-white pb-28 font-tajawal select-none"
    >
      {/* HAWA Messages Header */}
      <header className="sticky top-0 z-30 bg-[#111214]/95 backdrop-blur-2xl border-b border-white/[0.06]">
        <div className="max-w-5xl mx-auto px-4 pt-3.5 pb-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveSubMode('chats')}
                className={`relative pb-1.5 text-lg transition ${
                  activeSubMode === 'chats' ? 'font-black text-white' : 'font-semibold text-zinc-500'
                }`}
              >
                الرسائل
                {activeSubMode === 'chats' && (
                  <span className="absolute bottom-0 inset-x-1 h-[3px] rounded-full bg-[#2DD4BF] shadow-[0_0_10px_#2DD4BF]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSubMode('records')}
                className={`relative pb-1.5 text-lg transition ${
                  activeSubMode === 'records' ? 'font-black text-white' : 'font-semibold text-zinc-500'
                }`}
              >
                السجلات
                {activeSubMode === 'records' && (
                  <span className="absolute bottom-0 inset-x-1 h-[3px] rounded-full bg-[#2DD4BF] shadow-[0_0_10px_#2DD4BF]" />
                )}
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-500 absolute top-1/2 -translate-y-1/2 right-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم أو رقم ID..."
                className="w-full h-9 bg-[#191a1e] border border-white/[0.08] rounded-full pr-9 pl-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF]"
              />
            </div>
          </div>

          {/* HAWA Top Horizontal Shortcut Strip: غرفتي + Active Friends */}
          {activeSubMode === 'chats' && (
            <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar pt-0.5 pb-1">
              <button
                type="button"
                onClick={() => {
                  if (myOwnedRoom) joinRoom(myOwnedRoom.id);
                  else setActiveModal('create_room');
                }}
                className="flex flex-col items-center gap-1 shrink-0 group"
              >
                <div className="relative w-13 h-13 rounded-full bg-gradient-to-br from-[#2DD4BF] to-emerald-500 p-[2px] shadow-[0_0_16px_rgba(45,212,191,0.35)]">
                  <div className="w-full h-full rounded-full bg-[#191a1e] flex items-center justify-center text-[#2DD4BF]">
                    {myOwnedRoom ? <Radio className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                  </div>
                </div>
                <span className="text-[10.5px] font-bold text-[#2DD4BF]">غرفتي</span>
              </button>

              {realPeers.slice(0, 10).map((peer) => (
                <button
                  key={`quick_${peer.id}`}
                  type="button"
                  onClick={() => openThread(peer.id)}
                  className="flex flex-col items-center gap-1 shrink-0 max-w-[58px]"
                >
                  <div className="relative">
                    <img
                      src={peer.avatar}
                      alt={peer.displayName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-white/10"
                    />
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#111214]" />
                  </div>
                  <span className="text-[10px] text-zinc-400 truncate w-full text-center">
                    {peer.displayName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-4">
        {activeSubMode === 'records' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 bg-[#191a1e] p-1 rounded-full border border-white/[0.06] text-xs">
                {[
                  { id: 'all', label: 'الكل' },
                  { id: 'lucky_win', label: 'هدايا الحظ 🍀' },
                  { id: 'recharge', label: 'الشحن 🪙' },
                  { id: 'gift', label: 'الهدايا 🎁' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRecordsFilter(f.id as typeof recordsFilter)}
                    className={`px-3.5 py-1.5 rounded-full font-bold transition-colors ${
                      recordsFilter === f.id
                        ? 'bg-[#2DD4BF] text-[#071512]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-zinc-400 font-mono">
                الإجمالي: {filteredRecords.length}
              </span>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="rounded-3xl bg-[#191a1e] border border-white/[0.06] p-12 text-center text-xs text-zinc-400">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                لا توجد سجلات مطابقة حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredRecords.slice(0, 40).map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-2xl bg-[#191a1e] border border-white/[0.06] flex items-center justify-between gap-3"
                  >
                    <div className="text-right min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        {tx.type === 'lucky_win' && (
                          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate">{tx.details}</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                        {tx.timestamp}
                      </div>
                    </div>
                    <div className="text-left shrink-0 font-mono font-black text-xs">
                      {tx.coinsDelta !== 0 && (
                        <div className={tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          {tx.coinsDelta > 0
                            ? `+${tx.coinsDelta.toLocaleString('en-US')}`
                            : tx.coinsDelta.toLocaleString('en-US')}{' '}
                          🪙
                        </div>
                      )}
                      {tx.diamondsDelta !== 0 && (
                        <div className="text-fuchsia-400">
                          {tx.diamondsDelta > 0
                            ? `+${tx.diamondsDelta.toLocaleString('en-US')}`
                            : tx.diamondsDelta.toLocaleString('en-US')}{' '}
                          💎
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Thread List */}
            <div className="md:col-span-5 rounded-3xl bg-[#191a1e] border border-white/[0.06] divide-y divide-white/[0.05] overflow-hidden shadow-xl">
              {/* Official System & Wallet Activity Thread */}
              <button
                type="button"
                onClick={() => openThread('system')}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 transition-colors text-right ${
                  selectedUserId === 'system' ? 'bg-[#2DD4BF]/10' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#2DD4BF] to-teal-600 text-[#071512] flex items-center justify-center shrink-0 shadow">
                    <Bell className="w-5 h-5 stroke-[2.3]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-white">إشعارات النظام</h3>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#2DD4BF]/15 text-[#2DD4BF] text-[9px] font-black">
                        رسمي
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {mySystemAlerts[0]?.details || 'كل تحديثات المحفظة والهدايا هنا'}
                    </p>
                  </div>
                </div>

                <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                  {mySystemAlerts[0]?.timestamp?.slice(11, 16) || 'الآن'}
                </span>
              </button>

              {/* Direct Message Peers */}
              {filteredPeers.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2 text-zinc-500 text-xs">
                  <MessageSquare className="w-7 h-7 mx-auto opacity-40" />
                  <p>لا يوجد مستخدمون مطابقون للبحث.</p>
                </div>
              ) : (
                filteredPeers.map((peer) => {
                  const peerMsgs = messagesByPeer[peer.id] || [];
                  const lastMsg = peerMsgs[peerMsgs.length - 1];
                  const isSelected = selectedUserId === peer.id;

                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => openThread(peer.id)}
                      className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 transition-colors text-right ${
                        isSelected ? 'bg-[#2DD4BF]/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={peer.avatar}
                          alt={peer.displayName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover ring-1 ring-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-white truncate">
                              {peer.displayName}
                            </h3>
                            {peer.vipLevel > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-mono font-bold shrink-0">
                                VIP{peer.vipLevel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {lastMsg ? lastMsg.text : `ID: ${peer.userCode} · اضغط للمحادثة`}
                          </p>
                        </div>
                      </div>

                      <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                        {lastMsg ? lastMsg.time : ''}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Desktop Conversation Split Pane */}
            <div className="hidden md:flex md:col-span-7 flex-col h-[calc(100dvh-230px)] min-h-[440px] rounded-3xl bg-[#191a1e] border border-white/[0.06] overflow-hidden shadow-xl">
              <div className="px-5 py-3.5 bg-[#1d1f25] border-b border-white/[0.06] flex items-center justify-between shrink-0">
                {selectedUserId === 'system' ? (
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#2DD4BF]" />
                    <span className="text-sm font-bold text-white">إشعارات النظام والمحفظة</span>
                  </div>
                ) : selectedPeer ? (
                  <button
                    type="button"
                    onClick={() => {
                      setViewingProfileUser(selectedPeer);
                      setActiveModal('profile');
                    }}
                    className="flex items-center gap-2.5 hover:opacity-90"
                  >
                    <img
                      src={selectedPeer.avatar}
                      alt={selectedPeer.displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-[#2DD4BF]/40"
                    />
                    <div className="text-right">
                      <div className="text-sm font-bold text-white">{selectedPeer.displayName}</div>
                      <div className="text-[10px] text-zinc-400 font-mono">
                        ID: {selectedPeer.userCode}
                      </div>
                    </div>
                  </button>
                ) : (
                  <span className="text-sm text-zinc-400">اختر محادثة للعرض</span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
                {selectedUserId === 'system' ? (
                  mySystemAlerts.length === 0 ? (
                    <div className="text-center py-14 text-xs text-zinc-500">
                      لا توجد إشعارات أو عمليات مسجلة بعد.
                    </div>
                  ) : (
                    mySystemAlerts.slice(0, 25).map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.06] text-right space-y-1"
                      >
                        <div className="text-xs font-semibold text-white">{tx.details}</div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                          <span>{tx.timestamp}</span>
                          {tx.coinsDelta !== 0 && (
                            <span className={tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {tx.coinsDelta > 0
                                ? `+${tx.coinsDelta.toLocaleString('en-US')}`
                                : tx.coinsDelta.toLocaleString('en-US')}{' '}
                              🪙
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )
                ) : activeConversationMessages.length === 0 ? (
                  <div className="text-center py-14 text-xs text-zinc-500">
                    ابدأ المحادثة مع {selectedPeer?.displayName} الآن.
                  </div>
                ) : (
                  activeConversationMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.isMe ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          m.isMe
                            ? 'bg-[#2DD4BF] text-[#071512] font-bold rounded-tl-none'
                            : 'bg-white/10 text-white rounded-tr-none'
                        }`}
                      >
                        {m.text}
                      </div>
                      <span className="text-[10px] text-zinc-500 font-mono mt-1">{m.time}</span>
                    </div>
                  ))
                )}
              </div>

              {selectedUserId && selectedUserId !== 'system' && (
                <form
                  onSubmit={handleSendReply}
                  className="p-3.5 bg-[#1d1f25] border-t border-white/[0.06] flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    placeholder="اكتب رسالة خاصة..."
                    className="flex-1 h-10 bg-[#111214] border border-white/10 rounded-full px-4 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF]"
                  />
                  <button
                    type="submit"
                    className="w-10 h-10 rounded-full bg-[#2DD4BF] hover:brightness-105 text-[#071512] flex items-center justify-center shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Drill-Down Modal (< md) */}
      {mobileShowDetail && selectedUserId && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/75 backdrop-blur-sm flex items-end justify-center">
          <div className="w-full h-[85dvh] bg-[#141518] border-t border-white/10 rounded-t-3xl flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-[#191a1e] border-b border-white/[0.06] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="w-9 h-9 rounded-full bg-white/8 flex items-center justify-center text-zinc-200"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {selectedUserId === 'system' ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">إشعارات النظام</span>
                  <Bell className="w-4 h-4 text-[#2DD4BF]" />
                </div>
              ) : selectedPeer ? (
                <button
                  type="button"
                  onClick={() => {
                    setViewingProfileUser(selectedPeer);
                    setActiveModal('profile');
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="text-right">
                    <div className="text-sm font-bold text-white">{selectedPeer.displayName}</div>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      ID: {selectedPeer.userCode}
                    </div>
                  </div>
                  <img
                    src={selectedPeer.avatar}
                    alt={selectedPeer.displayName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-[#2DD4BF]/40"
                  />
                </button>
              ) : null}

              <div className="w-9" />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {selectedUserId === 'system' ? (
                mySystemAlerts.length === 0 ? (
                  <div className="text-center py-12 text-xs text-zinc-500">
                    لا توجد إشعارات أو عمليات مسجلة بعد.
                  </div>
                ) : (
                  mySystemAlerts.slice(0, 20).map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-[#191a1e] border border-white/[0.06] text-right space-y-1"
                    >
                      <div className="text-xs font-semibold text-white">{tx.details}</div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                        <span>{tx.timestamp}</span>
                        {tx.coinsDelta !== 0 && (
                          <span className={tx.coinsDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {tx.coinsDelta > 0
                              ? `+${tx.coinsDelta.toLocaleString()}`
                              : tx.coinsDelta.toLocaleString()}{' '}
                            🪙
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )
              ) : activeConversationMessages.length === 0 ? (
                <div className="text-center py-12 text-xs text-zinc-500">
                  ابدأ المحادثة مع {selectedPeer?.displayName} الآن.
                </div>
              ) : (
                activeConversationMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.isMe ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                        m.isMe
                          ? 'bg-[#2DD4BF] text-[#071512] font-bold rounded-tl-none'
                          : 'bg-white/10 text-white rounded-tr-none'
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono mt-1">{m.time}</span>
                  </div>
                ))
              )}
            </div>

            {selectedUserId !== 'system' && (
              <form
                onSubmit={handleSendReply}
                className="p-3 bg-[#191a1e] border-t border-white/[0.06] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="اكتب رسالة خاصة..."
                  className="flex-1 h-10 bg-[#111214] border border-white/10 rounded-full px-4 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF]"
                />
                <button
                  type="submit"
                  className="w-10 h-10 rounded-full bg-[#2DD4BF] text-[#071512] flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
