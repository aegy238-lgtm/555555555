import React from 'react';

interface RulesModalProps {
  onClose: () => void;
}

const RULES = [
  'اختر مبلغ رهانك والدولة التي تريد الرهان عليها.',
  'ضع رهانك قبل انتهاء العد التنازلي. بعدها تتنافس 8 فرق لتحديد الفائز بكأس هرقل.',
  'إذا طابق الفريق الفائز اختيارك، تحصل على مكافأة بحسب مضاعف الدفع المقابل.',
  'بعد كل جولة رهان، توجد فرصة لتفعيل جائزة المشاهد المحظوظ (Jackpot). يحصل اللاعب الذي يُختار مشاهدًا محظوظًا على جائزة ضخمة.',
  'مع انضمام المزيد من اللاعبين، يستمر صندوق الجوائز الرسمي في النمو. يمكن للمشاهد المحظوظ الفوز بما يصل إلى 70% من الصندوق الحالي بغض النظر عن مبلغ رهانه.',
];

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-8"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[390px] rounded-xl border-2 border-[#b5c2b9] shadow-[0_12px_40px_rgba(0,0,0,0.85)] overflow-visible"
        style={{
          background:
            'linear-gradient(180deg, #103818 0%, #0d3115 55%, #092710 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top metallic silver header bar */}
        <div
          className="relative h-12 rounded-t-[10px] flex items-center justify-center border-b border-[#5b7063]"
          style={{
            background:
              'linear-gradient(180deg, #8b9491 0%, #5c6562 45%, #464e4c 100%)',
          }}
        >
          {/* Notched dark-green title ribbon */}
          <div
            className="relative flex items-center justify-center gap-6 px-9 h-9 border border-[#a5b8ac]"
            style={{
              background:
                'linear-gradient(180deg, #1d4e27 0%, #0f3518 60%, #0a2811 100%)',
              clipPath:
                'polygon(14px 0%, calc(100% - 14px) 0%, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0% 50%)',
            }}
          >
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
            <h2 className="text-[19px] font-black text-white tracking-wide drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
              القواعد
            </h2>
            <span className="w-2 h-2 rotate-45 bg-white/90 shrink-0" />
          </div>
        </div>

        {/* Floating top-right close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute -top-3.5 -right-2.5 z-20 w-10 h-10 rounded-full active:scale-90 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-yellow-300"
        >
          <img
            src="/assets/games/world-cup/btn_close.png"
            alt="إغلاق"
            className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]"
          />
        </button>

        {/* Rules content body */}
        <div className="px-6 py-6 max-h-[68vh] overflow-y-auto game-scroll">
          <ul className="space-y-7" dir="rtl">
            {RULES.map((rule, idx) => (
              <li
                key={idx}
                className="relative flex items-start justify-between gap-4 text-right"
              >
                <p className="text-[13.5px] leading-[1.7] text-[#e8f5e9] font-semibold flex-1">
                  {rule}
                </p>

                {/* Glowing gold/silver bullet orb + vertical divider line on the left (matching screenshot 2) */}
                <div className="relative flex flex-col items-center shrink-0 pt-1">
                  <span
                    className="w-4 h-4 rounded-full border-2 border-[#f3d478] shadow-[0_0_8px_rgba(250,204,21,0.75)]"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 35%, #555 0%, #111 70%)',
                    }}
                  />
                  {idx < RULES.length - 1 && (
                    <span className="w-[1px] h-10 mt-2 bg-gradient-to-b from-white/35 via-white/15 to-transparent" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom silver metallic footer bar with diamond markers */}
        <div
          className="h-6 rounded-b-[10px] border-t border-[#4b6b53] flex items-center justify-center gap-6 px-4"
          style={{
            background:
              'linear-gradient(180deg, #1f4d29 0%, #2a5f36 45%, #376d44 100%)',
          }}
        >
          <span className="w-1 h-1 rotate-45 bg-white/45" />
          <span className="w-1.5 h-1.5 rotate-45 bg-white/75" />
          <span className="w-2 h-2 rotate-45 bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
          <span className="w-1.5 h-1.5 rotate-45 bg-white/75" />
          <span className="w-1 h-1 rotate-45 bg-white/45" />
        </div>
      </div>
    </div>
  );
};
