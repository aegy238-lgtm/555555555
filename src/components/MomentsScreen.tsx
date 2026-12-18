import React, { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Camera,
  Heart,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { compressAndUploadMomentImage } from '../utils/momentImageUpload';

export const MomentsScreen: React.FC = () => {
  const {
    currentUser,
    users,
    socialPosts,
    createSocialPost,
    toggleLikeSocialPost,
    commentSocialPost,
    setViewingProfileUser,
    setActiveModal,
  } = useApp();

  const [subTab, setSubTab] = useState<'for_you' | 'following'>('for_you');
  const [composerOpen, setComposerOpen] = useState(false);
  const [postText, setPostText] = useState('');
  const [postImage, setPostImage] = useState('');
  const [postTopic, setPostTopic] = useState('لحظات');
  const [submitting, setSubmitting] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setImageUploading(true);
    const result = await compressAndUploadMomentImage(file, currentUser.id);
    setImageUploading(false);
    if (result.ok && result.imageUrl) {
      setPostImage(result.imageUrl);
    } else {
      setUploadError(result.error || 'تعذر رفع وضغط الصورة.');
    }
  };

  const handlePublish = async () => {
    if (imageUploading || (!postText.trim() && !postImage)) return;
    setSubmitting(true);
    const ok = await createSocialPost(postText, postImage || undefined, postTopic);
    setSubmitting(false);
    if (ok) {
      setPostText('');
      setPostImage('');
      setUploadError(null);
      setComposerOpen(false);
    }
  };

  const handleCommentSubmit = (postId: string) => {
    if (!commentText.trim()) return;
    commentSocialPost(postId, commentText);
    setCommentText('');
  };

  const visiblePosts =
    subTab === 'following'
      ? socialPosts.filter((p) => p.authorId === currentUser.id || p.likes.includes(currentUser.id))
      : socialPosts;

  const formatTimeAgo = (iso: string) => {
    const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return `منذ ${mins} د`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `منذ ${hrs} س`;
    return `منذ ${Math.floor(hrs / 24)} ي`;
  };

  const openAuthorProfile = (authorId: string) => {
    const found = users.find((u) => u.id === authorId);
    if (found) {
      setViewingProfileUser(found);
      setActiveModal('profile');
    }
  };

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-[#111214] text-white pb-28 font-tajawal">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#111214]/95 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="w-full px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSubTab('for_you')}
              className={`relative pb-1.5 text-base transition ${
                subTab === 'for_you' ? 'font-black text-white' : 'font-semibold text-zinc-500'
              }`}
            >
              لأجلك
              {subTab === 'for_you' && (
                <span className="absolute bottom-0 inset-x-1 h-0.5 rounded-full bg-[#2DD4BF] shadow-[0_0_8px_#2DD4BF]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('following')}
              className={`relative pb-1.5 text-base transition ${
                subTab === 'following' ? 'font-black text-white' : 'font-semibold text-zinc-500'
              }`}
            >
              متابعة
              {subTab === 'following' && (
                <span className="absolute bottom-0 inset-x-1 h-0.5 rounded-full bg-[#2DD4BF] shadow-[0_0_8px_#2DD4BF]" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 text-[#2DD4BF] text-xs font-extrabold hover:bg-[#2DD4BF]/25 transition active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            لحظات
          </button>
        </div>
      </header>

      {/* Posts Feed */}
      <div className="w-full px-3.5 pt-3.5 space-y-3.5">
        {visiblePosts.length === 0 ? (
          <div className="rounded-3xl bg-[#191a1e] border border-white/[0.06] p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2DD4BF]/12 border border-[#2DD4BF]/30 flex items-center justify-center text-[#2DD4BF] mb-3">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="text-base font-black text-white">شارك لحظاتك الأولى</h3>
            <p className="text-xs text-zinc-400 mt-1.5 max-w-xs mx-auto leading-relaxed">
              انشر صورك وأفكارك ليتفاعل معك أصدقاؤك في الغرف الصوتية — كل المنشورات محفوظة مباشرة على الخادم.
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#091412] text-xs font-black shadow-lg shadow-[#2DD4BF]/20 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              نشر لحظة جديدة
            </button>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const liked = post.likes.includes(currentUser.id);
            const isCommenting = commentPostId === post.id;
            return (
              <article
                key={post.id}
                className="rounded-3xl bg-[#191a1e] border border-white/[0.06] p-4 space-y-3"
              >
                {/* Author Header */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthorProfile(post.authorId)}
                    className="flex items-center gap-2.5 text-right min-w-0"
                  >
                    <img
                      src={post.authorAvatar || currentUser.avatar}
                      alt={post.authorName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-extrabold text-white truncate">
                          {post.authorName}
                        </span>
                        {post.authorVipLevel > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-black text-amber-300">
                            VIP{post.authorVipLevel}
                          </span>
                        )}
                        <span className="text-xs">{post.authorCountryFlag || '🇸🇦'}</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-2">
                        <span>{formatTimeAgo(post.createdAt)}</span>
                        {post.topic && (
                          <span className="text-[#2DD4BF]">#{post.topic}</span>
                        )}
                      </div>
                    </div>
                  </button>

                  {post.authorId !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() => openAuthorProfile(post.authorId)}
                      className="px-3 py-1 rounded-full bg-[#2DD4BF]/12 border border-[#2DD4BF]/30 text-[#2DD4BF] text-[11px] font-bold flex items-center gap-1 hover:bg-[#2DD4BF]/20 transition"
                    >
                      <UserPlus className="w-3 h-3" />
                      متابعة
                    </button>
                  )}
                </div>

                {/* Body Text */}
                {post.text && (
                  <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap">
                    {post.text}
                  </p>
                )}

                {/* Attached Image */}
                {post.imageUrl && (
                  <div className="rounded-2xl overflow-hidden bg-black/40 border border-white/[0.06]">
                    <img
                      src={post.imageUrl}
                      alt="صورة المنشور"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-80 object-cover"
                    />
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center gap-5">
                  <button
                    type="button"
                    onClick={() => toggleLikeSocialPost(post.id)}
                    className={`flex items-center gap-1.5 text-xs font-bold transition active:scale-95 ${
                      liked ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-rose-400' : ''}`} />
                    <span className="font-mono">{post.likes.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommentPostId(isCommenting ? null : post.id)}
                    className="flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="font-mono">{post.comments.length}</span>
                  </button>
                </div>

                {/* Comments Drawer */}
                {(isCommenting || post.comments.length > 0) && (
                  <div className="pt-2 space-y-2">
                    {post.comments.slice(-4).map((c) => (
                      <div
                        key={c.id}
                        className="px-3 py-2 rounded-xl bg-white/[0.04] text-xs flex items-start gap-2"
                      >
                        <span className="font-extrabold text-[#2DD4BF] shrink-0">
                          {c.userName}:
                        </span>
                        <span className="text-zinc-200">{c.text}</span>
                      </div>
                    ))}

                    {isCommenting && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommentSubmit(post.id);
                          }}
                          placeholder="اكتب تعليقاً لطيفاً..."
                          className="flex-1 bg-[#111214] border border-white/10 rounded-full px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF]"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommentSubmit(post.id)}
                          className="w-9 h-9 rounded-full bg-[#2DD4BF] text-[#081412] flex items-center justify-center active:scale-95 transition"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Floating Teal Compose Button anchored inside 430px phone shell */}
      <div className="fixed bottom-[78px] left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 z-30 pointer-events-none flex justify-end">
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          aria-label="نشر منشور جديد"
          className="pointer-events-auto w-13 h-13 rounded-full bg-gradient-to-br from-[#2DD4BF] to-emerald-500 text-[#071512] shadow-[0_10px_28px_rgba(45,212,191,0.45)] flex items-center justify-center active:scale-95 transition hover:brightness-105"
        >
          <Plus className="w-6 h-6 stroke-[2.6]" />
        </button>
      </div>

      {/* Post Composer Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end justify-center p-0">
          <div className="w-full max-w-[430px] rounded-t-3xl bg-[#191a1e] border-t border-white/10 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">نشر لحظة جديدة</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={4}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="بماذا تفكر اليوم؟ شارك لحظتك مع أصدقاء الغرف..."
              className="w-full rounded-2xl bg-[#111214] border border-white/10 p-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2DD4BF] resize-none"
            />

            {uploadError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-bold">
                {uploadError}
              </div>
            )}

            {postImage && (
              <div className="relative rounded-2xl overflow-hidden border border-white/10">
                <img
                  src={postImage}
                  alt="معاينة"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-52 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPostImage('')}
                  className="absolute top-2 left-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={imageUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-50"
                >
                  <Camera className="w-4 h-4 text-[#2DD4BF]" />
                  {imageUploading ? 'جاري الضغط والرفع...' : 'إرفاق صورة'}
                </button>

                <select
                  value={postTopic}
                  onChange={(e) => setPostTopic(e.target.value)}
                  className="bg-[#111214] border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-zinc-300"
                >
                  <option value="لحظات">#لحظات</option>
                  <option value="دردشة">#دردشة</option>
                  <option value="موسيقى">#موسيقى</option>
                  <option value="غرف">#غرف</option>
                </select>
              </div>

              <button
                type="button"
                disabled={submitting || imageUploading || (!postText.trim() && !postImage)}
                onClick={handlePublish}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-emerald-400 text-[#081513] text-xs font-black disabled:opacity-40 active:scale-95 transition"
              >
                {imageUploading ? 'جاري رفع الصورة...' : submitting ? 'جاري النشر...' : 'نشر الآن'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
