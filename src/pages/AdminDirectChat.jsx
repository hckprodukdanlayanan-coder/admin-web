import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquarePlus, Search, Send, UserRound, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

function contactName(contact) {
  return contact?.full_name?.trim() || contact?.phone || 'Kontak';
}

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDirectChat({ user }) {
  const adminId = user?.id;
  const [threads, setThreads] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [showContacts, setShowContacts] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [error, setError] = useState('');
  const messageList = useRef(null);
  const selectedThread = useMemo(
    () => threads.find(thread => thread.id === selectedRoomId) || null,
    [threads, selectedRoomId],
  );
  const visibleThreads = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    if (!query) return threads;
    return threads.filter(thread =>
      `${contactName(thread.contact)} ${thread.contact?.role || ''}`
        .toLocaleLowerCase('id-ID')
        .includes(query),
    );
  }, [threads, search]);

  const loadInbox = useCallback(async () => {
    if (!adminId) return;
    const { data: rooms, error: roomError } = await supabase
      .from('direct_chat_rooms')
      .select('id,contact_id,last_message,last_message_at,updated_at')
      .eq('admin_id', adminId)
      .order('updated_at', { ascending: false });
    if (roomError) {
      setError(`Gagal memuat percakapan: ${roomError.message}`);
      setLoadingThreads(false);
      return;
    }

    const contactIds = [...new Set((rooms || []).map(room => room.contact_id))];
    let profileById = new Map();
    if (contactIds.length) {
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id,full_name,phone,role')
        .in('id', contactIds);
      if (profileError) {
        setError(`Gagal memuat kontak: ${profileError.message}`);
        setLoadingThreads(false);
        return;
      }
      profileById = new Map((profiles || []).map(profile => [profile.id, profile]));
    }

    setError('');
    setThreads((rooms || []).map(room => ({
      ...room,
      contact: profileById.get(room.contact_id),
    })));
    setLoadingThreads(false);
  }, [adminId]);

  useEffect(() => {
    if (!adminId) return undefined;
    loadInbox();
    const channel = supabase
      .channel(`admin-direct-inbox-${adminId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_chat_rooms',
          filter: `admin_id=eq.${adminId}`,
        },
        loadInbox,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminId, loadInbox]);

  useEffect(() => {
    if (!selectedRoomId) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    const loadMessages = async () => {
      const { data, error: messageError } = await supabase
        .from('direct_chat_messages')
        .select('id,sender_id,message,created_at')
        .eq('room_id', selectedRoomId)
        .order('created_at', { ascending: true });
      if (!active) return;
      if (messageError) {
        setError(`Gagal memuat pesan: ${messageError.message}`);
        return;
      }
      setMessages(data || []);
    };
    loadMessages();
    const channel = supabase
      .channel(`admin-direct-messages-${selectedRoomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_chat_messages',
          filter: `room_id=eq.${selectedRoomId}`,
        },
        loadMessages,
      )
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [selectedRoomId]);

  useEffect(() => {
    if (messageList.current) {
      messageList.current.scrollTop = messageList.current.scrollHeight;
    }
  }, [messages]);

  async function openContact(contact) {
    if (!adminId) return;
    setError('');
    try {
      let { data: room, error: lookupError } = await supabase
        .from('direct_chat_rooms')
        .select('id')
        .eq('admin_id', adminId)
        .eq('contact_id', contact.id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (!room) {
        const result = await supabase
          .from('direct_chat_rooms')
          .insert({ admin_id: adminId, contact_id: contact.id })
          .select('id')
          .single();
        if (result.error?.code === '23505') {
          const retry = await supabase
            .from('direct_chat_rooms')
            .select('id')
            .eq('admin_id', adminId)
            .eq('contact_id', contact.id)
            .single();
          if (retry.error) throw retry.error;
          room = retry.data;
        } else {
          if (result.error) throw result.error;
          room = result.data;
        }
      }
      setSelectedRoomId(room.id);
      setShowContacts(false);
      await loadInbox();
    } catch (requestError) {
      setError(`Gagal membuka chat: ${requestError.message}`);
    }
  }

  async function loadContacts() {
    setShowContacts(true);
    setLoadingContacts(true);
    setError('');
    const { data, error: contactError } = await supabase
      .from('profiles')
      .select('id,full_name,phone,role')
      .eq('role', 'DRIVER')
      .neq('id', adminId)
      .order('full_name');
    if (contactError) {
      setError(`Gagal memuat daftar kontak: ${contactError.message}`);
    } else {
      setContacts(data || []);
    }
    setLoadingContacts(false);
  }

  async function sendMessage(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !selectedRoomId || !adminId) return;
    setError('');
    const { error: sendError } = await supabase
      .from('direct_chat_messages')
      .insert({
        room_id: selectedRoomId,
        sender_id: adminId,
        message,
      });
    if (sendError) {
      setError(`Pesan gagal dikirim: ${sendError.message}`);
      return;
    }
    setDraft('');
  }

  const contactQuery = search.trim().toLocaleLowerCase('id-ID');
  const visibleContacts = contacts.filter(contact =>
    `${contactName(contact)} ${contact.role || ''} ${contact.phone || ''}`
      .toLocaleLowerCase('id-ID')
      .includes(contactQuery),
  );

  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid h-[calc(100vh-11rem)] min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft md:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={`${selectedRoomId ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-r border-slate-200`}>
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div>
              <h2 className="font-extrabold">Percakapan</h2>
              <p className="text-xs text-slate-500">Chat pribadi admin dengan driver</p>
            </div>
            <button
              type="button"
              onClick={loadContacts}
              title="Chat baru"
              aria-label="Mulai chat baru"
              className="rounded-xl bg-brand-teal p-2 text-white hover:bg-brand-deep"
            >
              <MessageSquarePlus size={19} />
            </button>
          </div>
          <label className="relative m-3">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Cari percakapan..."
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-teal/30"
            />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingThreads && <p className="p-4 text-sm text-slate-500">Memuat chat...</p>}
            {!loadingThreads && !visibleThreads.length && (
              <p className="p-4 text-sm text-slate-500">
                Belum ada percakapan. Gunakan tombol chat baru untuk memilih kontak.
              </p>
            )}
            {visibleThreads.map(thread => (
              <button
                type="button"
                key={thread.id}
                onClick={() => setSelectedRoomId(thread.id)}
                className={`flex w-full items-center gap-3 border-b border-slate-100 p-3 text-left hover:bg-slate-50 ${selectedRoomId === thread.id ? 'bg-brand-bg' : ''}`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tosca text-brand-teal">
                  <UserRound size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{contactName(thread.contact)}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{formatTime(thread.last_message_at)}</span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-slate-500">
                    {thread.last_message || thread.contact?.role || 'Percakapan baru'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className={`${selectedRoomId ? 'flex' : 'hidden md:flex'} min-h-0 flex-col bg-[#f7f9f8]`}>
          {selectedThread ? (
            <>
              <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedRoomId(null)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
                  aria-label="Kembali ke daftar chat"
                >
                  <X size={18} />
                </button>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-tosca text-brand-teal">
                  <UserRound size={19} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-bold">{contactName(selectedThread.contact)}</h3>
                  <p className="text-xs text-slate-500">
                    Driver
                    {selectedThread.contact?.phone ? ` · ${selectedThread.contact.phone}` : ''}
                  </p>
                </div>
              </header>
              <div ref={messageList} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {!messages.length && (
                  <p className="mx-auto mt-8 w-fit rounded-full bg-white px-4 py-2 text-xs text-slate-500 shadow-sm">
                    Mulai percakapan dengan {contactName(selectedThread.contact)}
                  </p>
                )}
                {messages.map(message => {
                  const mine = message.sender_id === adminId;
                  return (
                    <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 shadow-sm ${mine ? 'rounded-br-sm bg-[#d9fdd3] text-slate-800' : 'rounded-bl-sm bg-white text-slate-800'}`}>
                        <p className="whitespace-pre-wrap break-words text-sm">{message.message}</p>
                        <p className="mt-1 text-right text-[10px] text-slate-400">{formatTime(message.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3">
                <textarea
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={1}
                  placeholder="Tulis pesan..."
                  className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-teal"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Kirim pesan"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-teal text-white hover:bg-brand-deep disabled:opacity-50"
                >
                  <Send size={17} />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
              <MessageSquarePlus size={42} className="mb-3 text-brand-teal/60" />
              <h3 className="font-bold text-slate-700">Chat Admin Harles Jujug</h3>
              <p className="mt-1 max-w-sm text-sm">
                Pilih percakapan atau mulai chat pribadi dengan driver.
              </p>
            </div>
          )}
        </section>
      </div>

      {showContacts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="direct-chat-contact-title" className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
            <header className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <h2 id="direct-chat-contact-title" className="font-extrabold">Chat baru</h2>
                <p className="text-xs text-slate-500">Pilih driver</p>
              </div>
              <button type="button" onClick={() => setShowContacts(false)} aria-label="Tutup" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </header>
            <label className="relative m-3">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Cari nama, nomor, atau peran..."
                className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-teal/30"
              />
            </label>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              {loadingContacts && <p className="p-3 text-sm text-slate-500">Memuat kontak...</p>}
              {!loadingContacts && !visibleContacts.length && <p className="p-3 text-sm text-slate-500">Kontak tidak ditemukan.</p>}
              {visibleContacts.map(contact => (
                <button
                  type="button"
                  key={contact.id}
                  onClick={() => openContact(contact)}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-50"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-tosca text-brand-teal">
                    <UserRound size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{contactName(contact)}</span>
                    <span className="block truncate text-xs text-slate-500">
                      Driver{contact.phone ? ` · ${contact.phone}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
