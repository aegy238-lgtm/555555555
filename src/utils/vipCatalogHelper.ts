import { VipExclusivePrivilege, VipNobleItem, VipNobleItemKind, VipTier } from '../types';

export interface DefaultVipNobleTemplate {
  id: string;
  kind: VipNobleItemKind;
  titleAr: string;
  icon: string;
  minLevel: number;
  previewable: boolean;
}

export const DEFAULT_VIP_NOBLE_TEMPLATES: DefaultVipNobleTemplate[] = [
  { id: 'vip_badge', kind: 'badge', titleAr: 'لقب VIP', icon: '👑', minLevel: 1, previewable: true },
  {
    id: 'vip_frame',
    kind: 'frame',
    titleAr: 'إطار الصورة الشخصية الحصري',
    icon: '🖼️',
    minLevel: 1,
    previewable: true,
  },
  { id: 'vip_bubble', kind: 'bubble', titleAr: 'فقاعة الدردشة', icon: '💬', minLevel: 1, previewable: true },
  { id: 'vip_entrance', kind: 'entrance', titleAr: 'عرض دخول رائع', icon: '✨', minLevel: 1, previewable: true },
  { id: 'vip_gift_fx', kind: 'gift_effect', titleAr: 'تأثير هدية خاصة', icon: '🎁', minLevel: 2, previewable: true },
  {
    id: 'vip_profile_bg',
    kind: 'profile_bg',
    titleAr: 'خلفية الصفحة الشخصية',
    icon: '🏛️',
    minLevel: 1,
    previewable: true,
  },
  { id: 'vip_car', kind: 'car', titleAr: 'سيارة فاخرة نادرة', icon: '🏎️', minLevel: 3, previewable: true },
  {
    id: 'vip_mic_wave',
    kind: 'mic_wave',
    titleAr: 'موجة صوتية للميكروفون',
    icon: '🎙️',
    minLevel: 2,
    previewable: true,
  },
  { id: 'vip_title_fx', kind: 'title_effect', titleAr: 'تأثيرات اللقب', icon: '⚜️', minLevel: 4, previewable: false },
  {
    id: 'vip_gift_tag',
    kind: 'gift_tag',
    titleAr: 'تعليق خاص للهدايا الخاصة',
    icon: '🎗️',
    minLevel: 5,
    previewable: false,
  },
  {
    id: 'vip_home_cover',
    kind: 'home_cover',
    titleAr: 'غلاف الصفحة الرئيسية الشخصية',
    icon: '🛡️',
    minLevel: 3,
    previewable: true,
  },
];

export interface DefaultVipPrivilegeTemplate {
  id: string;
  titleAr: string;
  descAr: string;
  icon: string;
  minLevel: number;
  previewable: boolean;
}

export const DEFAULT_VIP_PRIVILEGE_TEMPLATES: DefaultVipPrivilegeTemplate[] = [
  {
    id: 'privilege_gift',
    titleAr: 'هدية الامتياز',
    descAr: 'صندوق هدايا ومكافآت يومية حصرية عند تفعيل VIP.',
    icon: '🎁',
    minLevel: 1,
    previewable: true,
  },
  {
    id: 'extra_task_reward',
    titleAr: 'مكافأة إضافية للمهام',
    descAr: 'زيادة مكافآت المهام اليومية والأسبوعية بنسبة إضافية.',
    icon: '💰',
    minLevel: 1,
    previewable: false,
  },
  {
    id: 'room_priority',
    titleAr: 'عرض أولوية الغرفة',
    descAr: 'أولوية ظهور غرفتك وحضورك في قوائم الغرف النشطة.',
    icon: '🏠',
    minLevel: 1,
    previewable: true,
  },
  {
    id: 'exp_boost',
    titleAr: 'تسريع تجربة المستخدم',
    descAr: 'مضاعفة نقاط الخبرة والكاريزما لرفع مستواك بسرعة.',
    icon: '⚡',
    minLevel: 1,
    previewable: true,
  },
  {
    id: 'mic_emojis',
    titleAr: 'الرموز التعبيرية على المايك',
    descAr: 'إرسال إيموشنات حصرية ومتحركة أثناء الجلوس على المايك.',
    icon: '😊',
    minLevel: 2,
    previewable: false,
  },
  {
    id: 'store_discount',
    titleAr: 'خصم في المتجر',
    descAr: 'خصم خاص تلقائي على الإطارات والدخوليات في المتجر.',
    icon: '🏷️',
    minLevel: 2,
    previewable: false,
  },
  {
    id: 'birthday_gift',
    titleAr: 'هدية عيد ميلاد VIP',
    descAr: 'هدية احتفالية خاصة وكوينز إضافية في مناسبتك الخاصة.',
    icon: '🎂',
    minLevel: 3,
    previewable: false,
  },
  {
    id: 'login_bonus',
    titleAr: 'مكافأة العملات الذهبية لتسجيل الدخول لـ VIP',
    descAr: 'مكافأة يومية فورية من العملات الذهبية عند دخول التطبيق.',
    icon: '🪙',
    minLevel: 2,
    previewable: false,
  },
  {
    id: 'reject_strangers',
    titleAr: 'ارفض الاتصال من الغرباء',
    descAr: 'تحكم كامل بالخصوصية ومنع المراسلات والطلبات المزعجة.',
    icon: '🚫',
    minLevel: 3,
    previewable: false,
  },
  {
    id: 'public_chat_images',
    titleAr: 'إرسال الصور في الدردشة العامة',
    descAr: 'صلاحية مشاركة الصور والملصقات الخاصة داخل شات الغرفة.',
    icon: '🖼️',
    minLevel: 3,
    previewable: false,
  },
  {
    id: 'stealth_entry',
    titleAr: 'خلفية غامضة',
    descAr: 'إمكانية دخول الغرف وتصفحها بشكل متخفي دون إعلان عام.',
    icon: '🕵️',
    minLevel: 4,
    previewable: false,
  },
  {
    id: 'gif_avatar',
    titleAr: 'صورة GIF رمزية',
    descAr: 'تعيين صورة شخصية متحركة بصيغة GIF في ملفك الشخصي والغرف.',
    icon: '🎞️',
    minLevel: 4,
    previewable: false,
  },
  {
    id: 'anti_ban',
    titleAr: 'مضاد للحظر',
    descAr: 'حماية متقدمة ضد الحظر التلقائي من المشرفين الفرعيين.',
    icon: '🛡️',
    minLevel: 5,
    previewable: false,
  },
  {
    id: 'anti_kick',
    titleAr: 'منع الطرد',
    descAr: 'حصانة ملكية تمنع طردك من الغرف العامة إلا من المالك.',
    icon: '⛔',
    minLevel: 4,
    previewable: false,
  },
  {
    id: 'free_family',
    titleAr: 'إنشاء عائلة مجاناً',
    descAr: 'إمكانية إنشاء عائلة أو نادي خاص بدون رسوم تأسيس.',
    icon: '🏰',
    minLevel: 5,
    previewable: false,
  },
  {
    id: 'megaphone',
    titleAr: 'بوق',
    descAr: 'إرسال إعلانات ورسائل عامة عبر بوق الغرف الملكي.',
    icon: '📢',
    minLevel: 5,
    previewable: false,
  },
  {
    id: 'vip_support',
    titleAr: 'خدمة العملاء الحصرية',
    descAr: 'دعم فني أولوي ومباشر لكبار الشخصيات على مدار الساعة.',
    icon: '🎧',
    minLevel: 3,
    previewable: false,
  },
];

function getDirectMediaForKind(tier: VipTier, kind: VipNobleItemKind): string | undefined {
  switch (kind) {
    case 'badge':
      return tier.badgeUrl;
    case 'frame':
      return tier.frameUrl;
    case 'bubble':
      return tier.bubbleUrl;
    case 'entrance':
      return tier.entranceVideoUrl;
    case 'profile_bg':
      return tier.profileBgUrl;
    case 'car':
      return tier.carUrl;
    case 'mic_wave':
      return tier.micWaveUrl;
    case 'home_cover':
      return tier.homeCoverUrl;
    default:
      return undefined;
  }
}

export function resolveTierNobleItems(tier: VipTier): VipNobleItem[] {
  const existing = Array.isArray(tier.nobleItems) ? tier.nobleItems : [];
  if (existing.length > 0) {
    return existing.map((item) => {
      const directMedia = getDirectMediaForKind(tier, item.kind);
      return {
        ...item,
        mediaUrl: item.mediaUrl?.trim() || directMedia?.trim() || undefined,
      };
    });
  }

  return DEFAULT_VIP_NOBLE_TEMPLATES.map((tpl) => {
    const directMedia = getDirectMediaForKind(tier, tpl.kind);
    return {
      id: tpl.id,
      kind: tpl.kind,
      titleAr: tpl.titleAr,
      icon: tpl.icon,
      mediaUrl: directMedia?.trim() || undefined,
      unlocked: tier.level >= tpl.minLevel || Boolean(directMedia?.trim()),
      previewable: tpl.previewable || Boolean(directMedia?.trim()),
    };
  });
}

export function resolveTierPrivileges(tier: VipTier): VipExclusivePrivilege[] {
  const existing = Array.isArray(tier.exclusivePrivileges) ? tier.exclusivePrivileges : [];
  if (existing.length > 0) {
    return existing;
  }

  return DEFAULT_VIP_PRIVILEGE_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    titleAr: tpl.titleAr,
    descAr: tpl.descAr,
    icon: tpl.icon,
    unlocked: tier.level >= tpl.minLevel,
    previewable: tpl.previewable,
  }));
}

export function applyNobleItemPatchToTier(tier: VipTier, items: VipNobleItem[]): VipTier {
  const next: VipTier = {
    ...tier,
    nobleItems: items,
  };
  const findMedia = (kind: VipNobleItemKind) =>
    items.find((it) => it.kind === kind)?.mediaUrl?.trim() || undefined;

  const badgeMedia = findMedia('badge');
  const frameMedia = findMedia('frame');
  const bubbleMedia = findMedia('bubble');
  const entranceMedia = findMedia('entrance');
  const profileBgMedia = findMedia('profile_bg');
  const carMedia = findMedia('car');
  const micWaveMedia = findMedia('mic_wave');
  const homeCoverMedia = findMedia('home_cover');

  if (badgeMedia !== undefined || items.some((it) => it.kind === 'badge')) next.badgeUrl = badgeMedia;
  if (frameMedia !== undefined || items.some((it) => it.kind === 'frame')) next.frameUrl = frameMedia;
  if (bubbleMedia !== undefined || items.some((it) => it.kind === 'bubble')) next.bubbleUrl = bubbleMedia;
  if (entranceMedia !== undefined || items.some((it) => it.kind === 'entrance'))
    next.entranceVideoUrl = entranceMedia;
  if (profileBgMedia !== undefined || items.some((it) => it.kind === 'profile_bg'))
    next.profileBgUrl = profileBgMedia;
  if (carMedia !== undefined || items.some((it) => it.kind === 'car')) next.carUrl = carMedia;
  if (micWaveMedia !== undefined || items.some((it) => it.kind === 'mic_wave')) next.micWaveUrl = micWaveMedia;
  if (homeCoverMedia !== undefined || items.some((it) => it.kind === 'home_cover'))
    next.homeCoverUrl = homeCoverMedia;

  return next;
}
