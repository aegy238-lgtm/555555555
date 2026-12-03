import React, { useMemo } from 'react';
import {
  BASE_OMISSION_BEFORE_763,
  BetHistoryEntry,
  FOOD_ITEMS,
  FOOD_WHEEL_COIN_ICON,
  FOOD_WHEEL_SAD_EMOJI_ICON,
  OutcomeId,
  PlayableFoodId,
  RoundRecord,
  TREND_ROW_ORDER,
  TopWinnerInfo,
  formatCompactNumber,
  formatRoundCode,
  getWinningFoods,
} from './foodWheelTypes';

/* ==================== RESULT MODAL ==================== */
interface FoodWheelResultModalProps {
  roundNumber: number;
  outcome: OutcomeId;
  userStaked: number;
  userWon: number;
  secondsLeft: number;
  topWinner: TopWinnerInfo;
  onClose: () => void;
}

export const FoodWheelResultModal: React.FC<FoodWheelResultModalProps> = ({
  roundNumber,
  outcome,
  userStaked,
  userWon,
  secondsLeft,
  topWinner,
  onClose,
}) => {
  const outcomeItem = FOOD_ITEMS[outcome];
  const winningFoods = getWinningFoods(outcome);
  const didWin = userWon > 0;
  const didBet = userStaked > 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-3 py-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[430px] rounded-[24px] bg-[#ffffe2] border-[2.5px] border-[#51c551] shadow-[0_18px_45px_rgba(32,96,42,0.28)] pt-7 pb-6 px-4 overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sunburst & Winning Food bursting over top notch */}
        <div className="pointer-events-none absolute -top-[54px] left-1/2 -translate-x-1/2 flex items-center justify-center w-[132px] h-[132px]">
          <div className="absolute inset-0 rounded-full fw-sunburst-rays opacity-75 [mask-image:radial-gradient(circle,black_38%,transparent_72%)]" />
          <div className="relative z-10 w-[76px] h-[76px] flex items-center justify-center drop-shadow-[0_6px_12px_rgba(68,148,54,0.3)]">
            <img
              src={outcomeItem.icon}
              alt={outcomeItem.nameAr}
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        {/* Circular green X close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-[#52c74c] hover:bg-[#43b43d] active:scale-95 text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        {/* Inner scalloped decorative green frame */}
        <div className="relative rounded-[18px] border-[1.5px] border-[#59c659] border-t-0 pt-5 pb-5 px-3.5 mt-1">
          <svg
            viewBox="0 0 400 22"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -top-[1px] left-0 right-0 w-full h-[22px]"
          >
            <path
              d="M 1 21 L 1 12 Q 1 1 14 1 L 24 1 A 11 11 0 0 0 46 1 L 68 1 A 11 11 0 0 0 90 1 L 112 1 A 11 11 0 0 0 134 1 L 156 1 A 11 11 0 0 0 178 1 L 222 1 A 11 11 0 0 0 244 1 L 266 1 A 11 11 0 0 0 288 1 L 310 1 A 11 11 0 0 0 332 1 L 354 1 A 11 11 0 0 0 376 1 L 386 1 Q 399 1 399 12 L 399 21"
              fill="none"
              stroke="#59c659"
              strokeWidth="1.8"
            />
          </svg>

          {/* Top 2-column content area */}
          <div className="grid grid-cols-[1.02fr_1fr] gap-3 items-start mt-2">
            {/* LEFT BOX: Pastel mint card with yellow pin, countdown badge, and emoji/win */}
            <div className="relative rounded-[16px] bg-gradient-to-b from-[#c7fab6] via-[#d3fcce] to-[#defde8] p-3 pt-6 pb-4 flex flex-col items-center justify-center min-h-[174px] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#fff066] via-[#ffd01c] to-[#f49b00] shadow-[0_2px_4px_rgba(180,115,0,0.35)]" />
                <div className="w-[3.5px] h-3.5 -mt-1 rotate-[-14deg] rounded-full bg-gradient-to-b from-[#ff9800] to-[#d96c00]" />
                <div className="w-3.5 h-3.5 -mt-2 rounded-full bg-[#ffffe2] -z-10" />
              </div>

              <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-white text-[#48ad48] text-xs font-bold tabular-nums shadow-xs">
                {secondsLeft}s
              </div>

              {didWin ? (
                <div className="flex flex-col items-center justify-center text-center mt-2">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full bg-[#ffe65c]/60 blur-md" />
                    <img
                      src={FOOD_WHEEL_COIN_ICON}
                      alt="فوز"
                      className="relative w-16 h-16 object-contain drop-shadow-md animate-bounce"
                    />
                  </div>
                  <div className="mt-1 px-3 py-0.5 rounded-full bg-[#ff9b17] text-white font-extrabold text-sm tabular-nums shadow-sm">
                    +{userWon.toLocaleString('en-US')}
                  </div>
                </div>
              ) : (
                <img
                  src={FOOD_WHEEL_SAD_EMOJI_ICON}
                  alt="لم تفز"
                  className="w-[116px] h-[116px] object-contain mt-1 drop-shadow-[0_4px_8px_rgba(218,154,28,0.22)]"
                />
              )}
            </div>

            {/* RIGHT COLUMN: Round Win Banner + Arabic Message */}
            <div className="flex flex-col items-center pt-1">
              <div className="w-full rounded-[10px] border-[1.5px] border-[#51c551] overflow-hidden bg-[#fffff2] shadow-xs">
                <div
                  dir="rtl"
                  className="bg-gradient-to-b from-[#bdf5a3] via-[#cdf8bc] to-[#e1fce0] py-1 px-2 text-center text-[#39993c] text-xs font-bold tabular-nums"
                >
                  فوز بجولة {formatRoundCode(roundNumber)}:
                </div>
                <div className="py-1.5 px-2 flex items-center justify-center gap-1 flex-wrap bg-[#fffff4]">
                  {outcome === 'pizza' || outcome === 'salad' ? (
                    <>
                      <img
                        src={outcomeItem.icon}
                        alt={outcomeItem.nameAr}
                        className="w-7 h-7 object-contain"
                      />
                      <span className="text-[#51c551] font-extrabold text-xs">=</span>
                      {winningFoods.map((fid) => (
                        <img
                          key={fid}
                          src={FOOD_ITEMS[fid].icon}
                          alt={FOOD_ITEMS[fid].nameAr}
                          className="w-6 h-6 object-contain"
                        />
                      ))}
                    </>
                  ) : (
                    <img
                      src={outcomeItem.icon}
                      alt={outcomeItem.nameAr}
                      className="w-8 h-8 object-contain"
                    />
                  )}
                </div>
              </div>

              <div dir="rtl" className="mt-5 text-center leading-snug px-1">
                {didWin ? (
                  <>
                    <p className="text-[#2f9e36] font-extrabold text-[17px]">
                      تهانينا! لقد فزت
                    </p>
                    <p className="text-[#e68400] font-extrabold text-[16px] mt-1 tabular-nums">
                      {outcome === 'pizza'
                        ? 'جائزة البيتزا الكبرى!'
                        : outcome === 'salad'
                        ? 'جائزة السلطة الكبرى!'
                        : `ربحت ${userWon.toLocaleString('en-US')} عملة!`}
                    </p>
                  </>
                ) : didBet ? (
                  <>
                    <p className="text-[#3ca342] font-bold text-[17px]">إنه لأمر مؤسف</p>
                    <p className="text-[#3ca342] font-bold text-[16px] mt-0.5">
                      لقد فقدت الجائزة الكبرى!
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[#3ca342] font-bold text-[17px]">إنه لأمر مؤسف</p>
                    <p className="text-[#3ca342] font-bold text-[15px] mt-0.5">
                      لم تشارك بالرهان في هذه الجولة!
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* BOTTOM CENTER: #1 Top Winner Showcase */}
          <div className="mt-6 flex flex-col items-center">
            <span className="text-[#e39634] font-bold text-sm tracking-wide">
              {topWinner.name}
            </span>
            <div className="relative mt-2">
              <div className="absolute -top-2 -left-2 z-10 flex flex-col items-center">
                <svg
                  viewBox="0 0 24 14"
                  className="w-4 h-2.5 -mb-1 text-[#ffc107] drop-shadow-xs"
                  fill="currentColor"
                >
                  <path d="M2 12L4 3l5 5 3-7 3 7 5-5 2 9H2z" />
                </svg>
                <div className="w-7 h-7 rounded-full bg-gradient-to-b from-[#ffd53b] to-[#f79d15] border-2 border-[#fff9d4] text-white text-xs font-extrabold flex items-center justify-center shadow-sm">
                  1
                </div>
              </div>

              {topWinner.avatarUrl ? (
                <img
                  src={topWinner.avatarUrl}
                  alt={topWinner.name}
                  referrerPolicy="no-referrer"
                  className="w-[74px] h-[74px] rounded-full object-cover border-[3px] border-[#fff8cc] shadow-md"
                />
              ) : (
                <div
                  className="w-[74px] h-[74px] rounded-full flex items-center justify-center text-white font-extrabold text-xl border-[3px] border-[#fff8cc] shadow-md"
                  style={{ background: topWinner.avatarBg }}
                >
                  {topWinner.initials}
                </div>
              )}
            </div>

            <div className="mt-2 flex items-center gap-1.5">
              <img
                src={FOOD_WHEEL_COIN_ICON}
                alt="عملة"
                className="w-5 h-5 object-contain"
              />
              <span className="text-[#df8c26] font-extrabold text-base tabular-nums">
                {formatCompactNumber(topWinner.winAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== RULES MODAL ==================== */
interface FoodWheelRulesModalProps {
  chips: [number, number, number, number];
  bettingDurationSec: number;
  multipliers: Record<PlayableFoodId, number>;
  specialEnabled: boolean;
  onClose: () => void;
}

export const FoodWheelRulesModal: React.FC<FoodWheelRulesModalProps> = ({
  chips,
  bettingDurationSec,
  multipliers,
  specialEnabled,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-3 py-5"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="relative w-full max-w-[440px] max-h-[84vh] rounded-[22px] bg-[#ffffe2] border-[2.5px] border-[#51c551] shadow-[0_18px_45px_rgba(32,96,42,0.28)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center justify-center pt-5 pb-3 px-12 shrink-0">
          <h2 className="text-[#3ca342] font-extrabold text-[22px]">قواعد</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-4 left-4 w-8 h-8 rounded-full bg-[#52c74c] hover:bg-[#43b43d] active:scale-95 text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="fw-game-scroll overflow-y-auto px-6 pb-7 pt-1 text-[#a49354] text-[15px] leading-[1.85] font-semibold space-y-5">
          <div>
            <p>
              1. اختر قيمة الرهان من الأسفل ({chips.map((c) => c.toLocaleString('en-US')).join('، ')}
              )، ثم اضغط على أي صنف طعام لوضع رهانك قبل انتهاء عداد الجولة.
            </p>
          </div>
          <div>
            <p>
              2. يمكنك الرهان على أكثر من صنف طعام في نفس الجولة، وستُحسب مكافأة كل صنف بناءً على
              مضاعف الفوز المكتوب أسفله:
            </p>
            <p className="pr-4 mt-1 text-[#968346]">
              اللحوم: السجق (فوز {multipliers.sausage}×)، الدجاج (فوز {multipliers.chicken}×)،
              الجمبري (فوز {multipliers.shrimp}×)، الستيك (فوز {multipliers.steak}×).
            </p>
            <p className="pr-4 mt-1 text-[#968346]">
              الخضراوات: الطماطم (فوز {multipliers.tomato}×)، الفجل (فوز {multipliers.radish}×)،
              الفطر (فوز {multipliers.mushroom}×)، الذرة (فوز {multipliers.corn}×).
            </p>
          </div>
          <div>
            <p>
              3. تستمر مدة الرهان في كل جولة {bettingDurationSec} ثانية، وبعدها يبدأ السحب لإعلان
              الطعام الفائز في الجولة.
            </p>
          </div>
          {specialEnabled && (
            <div>
              <p>
                4. سيتم إطلاق يانصيب خاص في كل جولة باحتمالية مُحددة. سيُختار صنف طعام واحد كـ
                &apos;طبق&apos;:
              </p>
              <p className="pr-4 mt-3">
                أ. بيتزا: إذا كانت الإجابة بيتزا، فستُصبح جميع أصناف اللحوم &apos;أطباقًا
                لذيذة&apos; وتُحتسب ضمن الفائز.
              </p>
              <p className="pr-4 mt-3">
                ب. السلطة: إذا كانت النتيجة سلطة، تُصبح جميع الخضراوات &apos;أطباقًا شهية&apos;
                وتُحتسب للفوز.
              </p>
            </div>
          )}
          <div>
            <p>{specialEnabled ? '5' : '4'}. حساب المكافأة:</p>
            <p className="mt-1">
              عملات المكافأة = عدد العملات المستثمرة في الطعام الفائز (الأطباق الشهية) × مضاعف
              الطعام الفائز
            </p>
          </div>
          <p className="pt-2">
            قد يؤدي استخدام الغش، مثل المُحاكيات، إلى خسائر، لذا يُرجى اللعب على التطبيق الرسمي.
          </p>
        </div>
      </div>
    </div>
  );
};

/* ==================== TREND MODAL ==================== */
interface FoodWheelTrendModalProps {
  history: RoundRecord[];
  onClose: () => void;
}

const VISIBLE_COLS = 9;
const TOP_STRIP_COUNT = 11;

export const FoodWheelTrendModal: React.FC<FoodWheelTrendModalProps> = ({ history, onClose }) => {
  const topStrip = useMemo(() => history.slice(0, TOP_STRIP_COUNT), [history]);
  const visibleRounds = useMemo(() => history.slice(0, VISIBLE_COLS), [history]);

  const omissionMatrix = useMemo(() => {
    const chronological = [...history].reverse();
    const running: Record<OutcomeId, number> = { ...BASE_OMISSION_BEFORE_763 };
    const snapshots = new Map<number, Record<OutcomeId, number>>();
    for (const rec of chronological) {
      for (const item of TREND_ROW_ORDER) {
        if (rec.outcome === item) {
          running[item] = 0;
        } else {
          running[item] = running[item] + 1;
        }
      }
      snapshots.set(rec.roundNumber, { ...running });
    }
    return snapshots;
  }, [history]);

  const polylinePoints = useMemo(() => {
    return visibleRounds
      .map((rec, colIdx) => {
        const rowIdx = TREND_ROW_ORDER.indexOf(rec.outcome);
        if (rowIdx === -1) return null;
        const cx = colIdx * 100 + 50;
        const cy = rowIdx * 100 + 50;
        return `${cx},${cy}`;
      })
      .filter(Boolean)
      .join(' ');
  }, [visibleRounds]);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-2.5 py-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[460px] rounded-[22px] bg-[#ffffe6] border-[2.5px] border-[#61cc59] shadow-[0_20px_50px_rgba(24,88,36,0.34)] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-b from-[#d2f9b6] to-[#e4fdd5] py-3.5 px-12 flex items-center justify-center shrink-0">
          <h2 dir="rtl" className="text-[#2f9938] font-extrabold text-[20px]">
            تفاصيل الاتجاه
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-1/2 -translate-y-1/2 right-3.5 w-8 h-8 rounded-full bg-[#52c74c] hover:bg-[#43b43d] active:scale-95 text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="p-2.5 pt-2 flex flex-col overflow-hidden">
          <div className="flex items-center rounded-[10px] overflow-hidden bg-[#f2fde7] border border-[#daf5c7]">
            <div className="w-[46px] sm:w-[54px] shrink-0 h-10 bg-[#d5f7bb]" />
            <div className="flex-1 flex items-center justify-around px-1.5 py-1.5 gap-0.5 overflow-x-auto">
              {topStrip.map((rec, idx) => {
                const item = FOOD_ITEMS[rec.outcome];
                const isLatest = idx === 0;
                return (
                  <div
                    key={`${rec.roundNumber}-${idx}`}
                    title={`جولة ${rec.roundNumber}: ${item.nameAr}`}
                    className={`w-[27px] h-[27px] sm:w-[30px] sm:h-[30px] rounded-full flex items-center justify-center shrink-0 shadow-xs ${
                      isLatest ? 'bg-[#f58a27]' : 'bg-[#56ca45]'
                    }`}
                  >
                    <img
                      src={item.whiteIcon}
                      alt={item.nameAr}
                      className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] object-contain"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div dir="rtl" className="text-center text-[#3ca342] font-bold text-[15px] py-1.5">
            تفاصيل
          </div>

          <div className="rounded-[14px] overflow-hidden border border-[#d6f5bf] bg-[#eefce3]">
            <div className="grid grid-cols-[48px_1fr] sm:grid-cols-[56px_1fr] bg-[#dbf9c3]">
              <div className="h-8 bg-[#cef5b0]" />
              <div
                className="grid items-center h-8 text-[#3ea444] font-bold text-[11px] sm:text-[12px] tabular-nums"
                style={{ gridTemplateColumns: `repeat(${visibleRounds.length}, minmax(0, 1fr))` }}
              >
                {visibleRounds.map((rec) => (
                  <div key={rec.roundNumber} className="text-center">
                    {rec.roundNumber}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[48px_1fr] sm:grid-cols-[56px_1fr]">
              <div className="flex flex-col bg-[#d5f7bb]">
                {TREND_ROW_ORDER.map((foodId, rIdx) => {
                  const item = FOOD_ITEMS[foodId];
                  return (
                    <div
                      key={foodId}
                      className={`h-[34px] sm:h-[38px] flex items-center justify-center ${
                        rIdx % 2 === 1 ? 'bg-[#cef4b2]/70' : ''
                      }`}
                    >
                      <div className="w-[27px] h-[27px] sm:w-[30px] sm:h-[30px] rounded-full bg-white flex items-center justify-center shadow-xs p-0.5">
                        <img
                          src={item.icon}
                          alt={item.nameAr}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative">
                {visibleRounds.length > 1 && (
                  <svg
                    viewBox={`0 0 ${visibleRounds.length * 100} ${TREND_ROW_ORDER.length * 100}`}
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full z-10"
                  >
                    <polyline
                      points={polylinePoints}
                      fill="none"
                      stroke="#58ca47"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

                <div className="flex flex-col">
                  {TREND_ROW_ORDER.map((foodId, rIdx) => {
                    const item = FOOD_ITEMS[foodId];
                    return (
                      <div
                        key={foodId}
                        className={`grid items-center h-[34px] sm:h-[38px] ${
                          rIdx % 2 === 0 ? 'bg-[#f4feea]' : 'bg-[#eafad9]'
                        }`}
                        style={{
                          gridTemplateColumns: `repeat(${visibleRounds.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {visibleRounds.map((rec, cIdx) => {
                          const isHit = rec.outcome === foodId;
                          const isLatestCol = cIdx === 0;
                          const snap = omissionMatrix.get(rec.roundNumber);
                          const count = snap ? snap[foodId] : 0;
                          return (
                            <div
                              key={`${foodId}-${rec.roundNumber}`}
                              className="relative flex items-center justify-center h-full"
                            >
                              {isHit ? (
                                <div
                                  className={`relative z-20 w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] rounded-full flex items-center justify-center shadow-sm ${
                                    isLatestCol ? 'bg-[#f58a27]' : 'bg-[#56ca45]'
                                  }`}
                                >
                                  <img
                                    src={item.whiteIcon}
                                    alt={item.nameAr}
                                    className="w-[17px] h-[17px] sm:w-[20px] sm:h-[20px] object-contain"
                                  />
                                </div>
                              ) : (
                                <span className="text-[#4ca650] font-semibold text-[11px] sm:text-[12px] tabular-nums">
                                  {count >= 500 ? '500+' : count}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== BET HISTORY MODAL ==================== */
interface FoodWheelBetHistoryModalProps {
  entries: BetHistoryEntry[];
  onClose: () => void;
}

export const FoodWheelBetHistoryModal: React.FC<FoodWheelBetHistoryModalProps> = ({
  entries,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-3 py-5"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="relative w-full max-w-[440px] max-h-[82vh] rounded-[22px] bg-[#ffffe2] border-[2.5px] border-[#51c551] shadow-[0_18px_45px_rgba(32,96,42,0.28)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-b from-[#d2f9b6] to-[#e4fdd5] py-3.5 px-12 flex items-center justify-center shrink-0">
          <h2 className="text-[#2f9938] font-extrabold text-[20px]">سجل الرهانات</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="absolute top-1/2 -translate-y-1/2 left-3.5 w-8 h-8 rounded-full bg-[#52c74c] hover:bg-[#43b43d] active:scale-95 text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="fw-game-scroll overflow-y-auto p-3.5 space-y-2.5 flex-1">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-[#7ea66e] font-bold text-base">
              لا توجد رهانات مسجلة بعد.
              <p className="text-xs font-semibold text-[#99b38a] mt-1">
                اختر قيمة العملة واضغط على أي صنف طعام للبدء!
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              const outcomeItem = FOOD_ITEMS[entry.outcome];
              const isWin = entry.totalWon > 0;
              const betEntries = Object.entries(entry.bets) as [PlayableFoodId, number][];
              return (
                <div
                  key={entry.id}
                  className="rounded-[14px] bg-[#f5feea] border border-[#cef2b5] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between border-b border-[#dff5cb] pb-1.5">
                    <span className="text-[#3ca342] font-bold text-sm tabular-nums">
                      جولة {formatRoundCode(entry.roundNumber)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#6f9664] font-semibold">الفائز:</span>
                      <img
                        src={outcomeItem.icon}
                        alt={outcomeItem.nameAr}
                        className="w-6 h-6 object-contain"
                      />
                      <span className="text-xs font-bold text-[#38953d]">
                        {outcomeItem.nameAr}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {betEntries.map(([fid, amt]) => (
                        <div
                          key={fid}
                          className="flex items-center gap-1 bg-white/90 border border-[#d6f2c1] rounded-lg px-1.5 py-0.5"
                        >
                          <img
                            src={FOOD_ITEMS[fid].icon}
                            alt={FOOD_ITEMS[fid].nameAr}
                            className="w-4 h-4 object-contain"
                          />
                          <span className="text-[11px] font-bold text-[#8c6828] tabular-nums">
                            {formatCompactNumber(amt)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <div className="text-[11px] text-[#8f8959] font-semibold">
                        الرهان: {entry.totalStaked.toLocaleString('en-US')}
                      </div>
                      <div
                        className={`text-sm font-extrabold ${
                          isWin ? 'text-[#289c30]' : 'text-[#d16c2c]'
                        }`}
                      >
                        {isWin
                          ? `+${entry.totalWon.toLocaleString('en-US')}`
                          : `-${entry.totalStaked.toLocaleString('en-US')}`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
