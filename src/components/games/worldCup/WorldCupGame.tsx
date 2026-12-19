import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../../../context/AppContext';
import { BettingGameConfig } from '../../../types';
import {
  BetRecord,
  ChipValue,
  FlyingChip,
  GamePhase,
  LeaderboardEntry,
  RoundWinnerEntry,
  TeamId,
  TournamentBracket,
} from './types/game';
import {
  BOT_PLAYERS,
  CHIPS,
  formatCoinsCompact,
  generateTournamentForChampion,
  INITIAL_DAILY_LEADERBOARD,
  INITIAL_HISTORY,
  INITIAL_WEEKLY_LEADERBOARD,
  pickWeightedChampion,
  TEAM_MAP,
  TEAMS,
} from './data/gameData';
import { soundEngine } from './utils/sound';
import { BracketArena } from './components/BracketArena';
import { RulesModal } from './components/RulesModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { RoundResultModal } from './components/RoundResultModal';
import { RecordsModal } from './components/RecordsModal';

type ActiveModal = 'none' | 'rules' | 'leaderboard' | 'records';

interface WorldCupGameProps {
  gameConfig: BettingGameConfig;
  onOpenWallet?: () => void;
  onExit?: () => void;
  onWinAnnouncement?: (
    gameName: string,
    gameIcon: string,
    winCoins: number,
    mult: number
  ) => void;
}

function pickWeightedFromTeams(ids: TeamId[]): TeamId {
  const pool = ids.length > 0 ? ids : TEAMS.map((t) => t.id);
  const totalW = pool.reduce((sum, id) => sum + TEAM_MAP[id].weight, 0);
  let r = Math.random() * totalW;
  for (const id of pool) {
    r -= TEAM_MAP[id].weight;
    if (r <= 0) return id;
  }
  return pool[0];
}

function pickControlledChampion(
  bets: Partial<Record<TeamId, number>>,
  winRatePercent: number
): TeamId {
  const betTeams = TEAMS.map((t) => t.id).filter((id) => (bets[id] ?? 0) > 0);
  const unbetTeams = TEAMS.map((t) => t.id).filter((id) => (bets[id] ?? 0) === 0);
  if (betTeams.length === 0) return pickWeightedChampion();
  const clamped = Math.max(0, Math.min(100, Number(winRatePercent) || 0));
  if (clamped <= 0 && unbetTeams.length > 0) return pickWeightedFromTeams(unbetTeams);
  if (clamped >= 100) return pickWeightedFromTeams(betTeams);
  const shouldWin = Math.random() * 100 < clamped;
  if (shouldWin) return pickWeightedFromTeams(betTeams);
  return unbetTeams.length > 0 ? pickWeightedFromTeams(unbetTeams) : pickWeightedFromTeams(betTeams);
}

export const WorldCupGame: React.FC<WorldCupGameProps> = ({
  gameConfig,
  onOpenWallet,
  onExit,
  onWinAnnouncement,
}) => {
  const { currentUser, applyGameRoundResult, setActiveModal: setAppModal } = useApp();

  const resolvedConfig = useMemo(() => {
    const m: Partial<NonNullable<NonNullable<typeof gameConfig.worldCupConfig>['multipliers']>> = gameConfig.worldCupConfig?.multipliers || {};
    return {
      winRate: Math.max(0, Math.min(100, Math.round(gameConfig.winRatePercent ?? 35))),
      roundDuration: Math.max(
        10,
        Math.min(35, Math.round(gameConfig.worldCupConfig?.roundDuration ?? 20))
      ),
      jackpotChance: Math.max(
        0,
        Math.min(30, Math.round(gameConfig.worldCupConfig?.jackpotChance ?? 9))
      ),
      jackpotBasePool: Math.max(
        500_000,
        Math.round(gameConfig.worldCupConfig?.jackpotBasePool ?? 13_526_242)
      ),
      multipliers: {
        es: Math.max(2, Math.min(200, Math.round(m.es ?? 4))),
        br: Math.max(2, Math.min(200, Math.round(m.br ?? 6))),
        pt: Math.max(2, Math.min(200, Math.round(m.pt ?? 12))),
        ma: Math.max(2, Math.min(200, Math.round(m.ma ?? 40))),
        fr: Math.max(2, Math.min(200, Math.round(m.fr ?? 4))),
        ar: Math.max(2, Math.min(200, Math.round(m.ar ?? 6))),
        de: Math.max(2, Math.min(200, Math.round(m.de ?? 12))),
        sa: Math.max(2, Math.min(200, Math.round(m.sa ?? 40))),
      } as Record<TeamId, number>,
    };
  }, [gameConfig.winRatePercent, gameConfig.worldCupConfig]);

  const [selectedChip, setSelectedChip] = useState<ChipValue>(1000);
  const [bets, setBets] = useState<Partial<Record<TeamId, number>>>({});
  const [lastRoundBets, setLastRoundBets] = useState<Partial<Record<TeamId, number>>>({});
  const [roundNumber, setRoundNumber] = useState<number>(955);
  const [phase, setPhase] = useState<GamePhase>('BETTING');
  const [countdown, setCountdown] = useState<number>(resolvedConfig.roundDuration);
  const [bracket, setBracket] = useState<TournamentBracket | null>(null);
  const [jackpot, setJackpot] = useState<number>(resolvedConfig.jackpotBasePool);
  const [history, setHistory] = useState<TeamId[]>(INITIAL_HISTORY);
  const [records, setRecords] = useState<BetRecord[]>([]);

  const [dailyBoard, setDailyBoard] = useState<LeaderboardEntry[]>(INITIAL_DAILY_LEADERBOARD);
  const [weeklyBoard, setWeeklyBoard] = useState<LeaderboardEntry[]>(INITIAL_WEEKLY_LEADERBOARD);
  const [userDailyReward, setUserDailyReward] = useState<number>(0);
  const [userWeeklyReward, setUserWeeklyReward] = useState<number>(0);

  const [resultSecondsLeft, setResultSecondsLeft] = useState<number>(5);
  const [lastResultSummary, setLastResultSummary] = useState<{
    roundNumber: number;
    champion: TeamId;
    userBet: number;
    userWin: number;
    jackpotWin: number;
    luckyViewerName: string | null;
    topWinners: RoundWinnerEntry[];
  } | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [pingMs, setPingMs] = useState<number>(198);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [flyingChips, setFlyingChips] = useState<FlyingChip[]>([]);

  const cabinetRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const totalStakedNow = useMemo(
    () => Object.values(bets).reduce((s, v) => s + (v || 0), 0),
    [bets]
  );

  const displayedBalance = Math.max(
    0,
    currentUser.coins - (phase === 'RESULT' ? 0 : totalStakedNow)
  );

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const roundRef = useRef(roundNumber);
  roundRef.current = roundNumber;
  const jackpotRef = useRef(jackpot);
  jackpotRef.current = jackpot;
  const configRef = useRef(resolvedConfig);
  configRef.current = resolvedConfig;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const gameNameRef = useRef(gameConfig.nameAr || 'بطولة كأس العالم');
  gameNameRef.current = gameConfig.nameAr || 'بطولة كأس العالم';
  const applyGameRoundResultRef = useRef(applyGameRoundResult);
  applyGameRoundResultRef.current = applyGameRoundResult;
  const onWinAnnouncementRef = useRef(onWinAnnouncement);
  onWinAnnouncementRef.current = onWinAnnouncement;

  const toastTimerRef = useRef<number | null>(null);
  const chipIdCounterRef = useRef<number>(1);
  const stageTimersRef = useRef<number[]>([]);

  useEffect(() => {
    setJackpot(resolvedConfig.jackpotBasePool);
  }, [resolvedConfig.jackpotBasePool]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2100);
  }, []);

  const clearStageTimers = useCallback(() => {
    stageTimersRef.current.forEach((t) => window.clearTimeout(t));
    stageTimersRef.current = [];
  }, []);

  const openRealWallet = useCallback(() => {
    soundEngine.playChipClick();
    if (onOpenWallet) {
      onOpenWallet();
    } else {
      setAppModal('wallet');
    }
  }, [onOpenWallet, setAppModal]);

  const startNextRound = useCallback(() => {
    clearStageTimers();
    setLastResultSummary(null);
    setBracket(null);
    setBets({});
    setRoundNumber((r) => r + 1);
    setCountdown(configRef.current.roundDuration);
    setPhase('BETTING');
  }, [clearStageTimers]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPingMs((prev) => {
        const delta = Math.floor(Math.random() * 25) - 12;
        return Math.min(285, Math.max(145, prev + delta));
      });
      setJackpot((prev) => prev + Math.floor(Math.random() * 65 + 15));
    }, 2400);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      clearStageTimers();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [clearStageTimers]);

  useEffect(() => {
    const handleAppBack = (ev: Event) => {
      if (activeModal !== 'none') {
        ev.preventDefault();
        setActiveModal('none');
        return;
      }
      if (phase === 'RESULT' && lastResultSummary) {
        ev.preventDefault();
        startNextRound();
        return;
      }
      if (onExit) {
        ev.preventDefault();
        onExit();
      }
    };
    window.addEventListener('auravoice:back', handleAppBack);
    return () => window.removeEventListener('auravoice:back', handleAppBack);
  }, [activeModal, phase, lastResultSummary, startNextRound, onExit]);

  const runTournamentSequence = useCallback(() => {
    clearStageTimers();
    const currentBets = { ...betsRef.current };
    const currentRound = roundRef.current;
    const cfg = configRef.current;
    const totalUserBet = Object.values(currentBets).reduce((s, v) => s + (v || 0), 0);
    if (totalUserBet > 0) {
      setLastRoundBets(currentBets);
    }

    const champion = pickControlledChampion(currentBets, cfg.winRate);
    const generatedBracket = generateTournamentForChampion(champion);
    setBracket(generatedBracket);

    setPhase('QUARTER_FINALS');
    soundEngine.playWhistle();

    const t1 = window.setTimeout(() => {
      soundEngine.playStageAdvance();
      setPhase('SEMI_FINALS');
    }, 1700);

    const t2 = window.setTimeout(() => {
      soundEngine.playStageAdvance();
      setPhase('FINAL');
    }, 3400);

    const t3 = window.setTimeout(() => {
      const champMult = cfg.multipliers[champion] || TEAM_MAP[champion].multiplier;
      const winningStake = currentBets[champion] || 0;
      const userWin = winningStake * champMult;

      let jackpotWin = 0;
      let luckyViewerName: string | null = null;
      if (totalUserBet > 0 && cfg.winRate > 0 && Math.random() * 100 < cfg.jackpotChance) {
        const share = Math.floor(jackpotRef.current * 0.08);
        jackpotWin = Math.max(50_000, Math.min(share, 1_500_000));
        luckyViewerName = currentUserRef.current.displayName;
        setJackpot((prev) => Math.max(5_000_000, prev - jackpotWin));
      }

      const totalCredit = userWin + jackpotWin;

      // Settle against real wallet + Supabase ledger
      if (totalUserBet > 0) {
        applyGameRoundResultRef.current({
          betCoins: totalUserBet,
          winCoins: totalCredit,
          gameName: gameNameRef.current,
        });
      }

      if (totalCredit > 0) {
        setUserDailyReward((prev) => prev + totalCredit);
        setUserWeeklyReward((prev) => prev + totalCredit);
        soundEngine.playVictory(jackpotWin > 0 || totalCredit >= 100_000);
        if (onWinAnnouncementRef.current && totalUserBet > 0) {
          const effMult = Math.max(1, Math.round(totalCredit / totalUserBet));
          onWinAnnouncementRef.current(gameNameRef.current, '🏆', totalCredit, effMult);
        }
      } else {
        soundEngine.playStageAdvance();
      }

      setHistory((prev) => [champion, ...prev].slice(0, 20));

      if (totalUserBet > 0) {
        const nowStr = new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setRecords((prev) =>
          [
            {
              roundNumber: currentRound,
              timestamp: nowStr,
              champion,
              totalBet: totalUserBet,
              totalWin: userWin,
              jackpotWin,
              bets: currentBets,
            },
            ...prev,
          ].slice(0, 40)
        );
      }

      const shuffledBots = [...BOT_PLAYERS].sort(() => Math.random() - 0.5).slice(0, 3);
      const candidates: Array<{ name: string; avatar: string; reward: number; isUser?: boolean }> =
        shuffledBots.map((bot, idx) => ({
          name: bot.name,
          avatar: bot.avatar,
          reward: (idx === 0 ? 50_000 : idx === 1 ? 20_000 : 10_000) * champMult,
        }));
      if (totalCredit > 0) {
        candidates.push({
          name: currentUserRef.current.displayName,
          avatar: currentUserRef.current.avatar || '/assets/games/world-cup/avatar_user.png',
          reward: totalCredit,
          isUser: true,
        });
      }
      candidates.sort((a, b) => b.reward - a.reward);
      const topWinners: RoundWinnerEntry[] = candidates.slice(0, 3).map((c, idx) => ({
        rank: (idx + 1) as 1 | 2 | 3,
        name: c.name,
        avatar: c.avatar,
        reward: c.reward,
        isUser: c.isUser,
      }));

      if (totalCredit > 0) {
        const updateBoard = (board: LeaderboardEntry[]) => {
          const filtered = board.filter((e) => !e.isUser);
          const prevUserEntry = board.find((e) => e.isUser);
          const nextEntry: LeaderboardEntry = {
            id: 'user_me',
            name: currentUserRef.current.displayName,
            avatar: currentUserRef.current.avatar || '/assets/games/world-cup/avatar_user.png',
            reward: (prevUserEntry?.reward || 0) + totalCredit,
            isUser: true,
          };
          return [...filtered, nextEntry].sort((a, b) => b.reward - a.reward).slice(0, 10);
        };
        setDailyBoard(updateBoard);
        setWeeklyBoard(updateBoard);
      }

      setLastResultSummary({
        roundNumber: currentRound,
        champion,
        userBet: totalUserBet,
        userWin,
        jackpotWin,
        luckyViewerName,
        topWinners,
      });
      setResultSecondsLeft(5);
      setPhase('RESULT');
    }, 5200);

    stageTimersRef.current = [t1, t2, t3];
  }, [clearStageTimers]);

  useEffect(() => {
    if (phase !== 'BETTING') return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          runTournamentSequence();
          return 0;
        }
        if (prev <= 4) soundEngine.playTick(true);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, runTournamentSequence]);

  useEffect(() => {
    if (phase !== 'RESULT') return;
    const timer = window.setInterval(() => {
      setResultSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          startNextRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, startNextRound]);

  const spawnFlyingChip = useCallback((chipVal: ChipValue, teamId: TeamId) => {
    const cabinet = cabinetRef.current;
    const chipEl = chipRefs.current[chipVal];
    const cellEl = cellRefs.current[teamId];
    if (!cabinet || !chipEl || !cellEl) return;
    const cabRect = cabinet.getBoundingClientRect();
    const cRect = chipEl.getBoundingClientRect();
    const tRect = cellEl.getBoundingClientRect();
    const chipOpt = CHIPS.find((c) => c.value === chipVal) || CHIPS[0];
    const id = chipIdCounterRef.current++;
    setFlyingChips((prev) => [
      ...prev,
      {
        id,
        chipImage: chipOpt.image,
        startX: cRect.left - cabRect.left + cRect.width / 2 - 16,
        startY: cRect.top - cabRect.top + cRect.height / 2 - 16,
        targetX: tRect.left - cabRect.left + tRect.width / 2 - 16,
        targetY: tRect.top - cabRect.top + tRect.height / 2 - 16,
      },
    ]);
    window.setTimeout(() => {
      setFlyingChips((prev) => prev.filter((fc) => fc.id !== id));
    }, 440);
  }, []);

  const handlePlaceBet = useCallback(
    (teamId: TeamId) => {
      if (phase !== 'BETTING') {
        soundEngine.playError();
        showToast('انتظر بدء الجولة القادمة للرهان');
        return;
      }
      if (displayedBalance < selectedChip) {
        soundEngine.playError();
        showToast('رصيدك غير كافٍ — اضغط + لشحن العملات');
        return;
      }
      setBets((prev) => ({
        ...prev,
        [teamId]: (prev[teamId] || 0) + selectedChip,
      }));
      setJackpot((j) => j + Math.floor(selectedChip * 0.03));
      soundEngine.playBetPlace();
      spawnFlyingChip(selectedChip, teamId);
    },
    [phase, displayedBalance, selectedChip, showToast, spawnFlyingChip]
  );

  const handleRepeatBet = useCallback(() => {
    if (phase !== 'BETTING') {
      soundEngine.playError();
      showToast('يمكن تكرار الرهان أثناء العد التنازلي فقط');
      return;
    }
    const entries = Object.entries(lastRoundBets).filter(([, amt]) => (amt || 0) > 0) as Array<
      [TeamId, number]
    >;
    if (entries.length === 0) {
      soundEngine.playError();
      showToast('لا يوجد رهان سابق لتكراره');
      return;
    }
    const requiredTotal = entries.reduce((sum, [, amt]) => sum + amt, 0);
    if (displayedBalance < requiredTotal) {
      soundEngine.playError();
      showToast('رصيدك غير كافٍ لتكرار الرهان السابق');
      return;
    }
    setBets((prev) => {
      const next = { ...prev };
      entries.forEach(([teamId, amt]) => {
        next[teamId] = (next[teamId] || 0) + amt;
      });
      return next;
    });
    setJackpot((j) => j + Math.floor(requiredTotal * 0.03));
    soundEngine.playBetPlace();
    entries.forEach(([teamId]) => spawnFlyingChip(selectedChip, teamId));
    showToast(`تم تكرار رهانك (${formatCoinsCompact(requiredTotal)})`);
  }, [phase, lastRoundBets, displayedBalance, selectedChip, spawnFlyingChip, showToast]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.enabled = next;
    if (next) soundEngine.playChipClick();
  };

  const orderedGridTeams = useMemo(
    () => [...TEAMS].sort((a, b) => a.gridOrder - b.gridOrder),
    []
  );

  return (
    <div
      dir="ltr"
      className="wc-scope relative w-full max-w-[436px] mx-auto rounded-[22px] overflow-hidden border border-emerald-300/25 shadow-[0_24px_65px_rgba(0,0,0,0.88)] select-none"
    >
      <div
        ref={cabinetRef}
        className="relative w-full min-h-[640px] flex flex-col justify-between overflow-hidden"
        style={{
          background:
            'linear-gradient(180deg, #0b2232 0%, #174c34 26%, #14442b 46%, #0c2b1e 72%, #071912 100%)',
        }}
      >
        <div className="pointer-events-none absolute top-0 inset-x-0 h-[31%] overflow-hidden">
          <img
            src="/assets/games/world-cup/bg_stadium_top.jpg"
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-top"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-16"
            style={{
              background:
                'linear-gradient(180deg, rgba(20,68,43,0) 0%, rgba(20,68,43,0.92) 100%)',
            }}
          />
        </div>

        <div
          className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 w-[320px] h-[240px] opacity-60"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(45,212,191,0.34) 0%, rgba(16,185,129,0.08) 52%, transparent 75%)',
          }}
        />

        {/* TOP BAR */}
        <header
          dir="ltr"
          className="relative z-20 flex items-start justify-between px-2.5 pt-2.5 pb-1 shrink-0"
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChipClick();
                  if (phase === 'BETTING' && totalStakedNow > 0) {
                    setBets({});
                    showToast('تم استرداد الرهان — اضغط مرة أخرى للخروج');
                    return;
                  }
                  onExit?.();
                }}
                aria-label="العودة لمركز الألعاب"
                className="w-[40px] h-[40px] rounded-full active:scale-90 transition-transform cursor-pointer"
              >
                <img
                  src="/assets/games/world-cup/btn_back.png"
                  alt="رجوع"
                  className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
                />
              </button>

              <div className="flex flex-col items-center leading-none">
                <svg
                  viewBox="0 0 36 24"
                  className="w-7 h-5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
                >
                  <path
                    d="M4 9 C11 2, 25 2, 32 9"
                    fill="none"
                    stroke="rgba(165, 195, 200, 0.5)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9 14 C14 9, 22 9, 27 14"
                    fill="none"
                    stroke="rgba(220, 145, 110, 0.85)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <circle cx="18" cy="19.5" r="3" fill="#22c55e" />
                </svg>
                <span className="text-[10.5px] font-bold text-slate-200/95 font-numeric bg-black/45 px-1.5 rounded -mt-0.5">
                  {pingMs}ms
                </span>
              </div>
            </div>

            <div className="flex items-center h-[28px] rounded-full bg-black/75 border border-yellow-500/60 pl-0.5 pr-0.5 shadow-[0_3px_10px_rgba(0,0,0,0.65)] min-w-[126px] justify-between">
              <img
                src="/assets/games/world-cup/icon_coin.png"
                alt="الرصيد"
                className="w-[23px] h-[23px] object-contain shrink-0"
              />
              <span className="px-2 font-digital font-bold text-[15px] text-[#fde047] tracking-wide leading-none">
                {displayedBalance.toLocaleString('en-US')}
              </span>
              <button
                type="button"
                onClick={openRealWallet}
                aria-label="شحن العملات"
                className="w-[23px] h-[23px] rounded-full active:scale-90 transition-transform cursor-pointer shrink-0"
              >
                <img
                  src="/assets/games/world-cup/icon_plus.png"
                  alt="شحن"
                  className="w-full h-full object-contain"
                />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              className="w-[38px] h-[38px] rounded-full active:scale-90 transition-transform cursor-pointer"
            >
              <img
                src={
                  soundEnabled
                    ? '/assets/games/world-cup/btn_sound_on.png'
                    : '/assets/games/world-cup/btn_sound_off.png'
                }
                alt="الصوت"
                className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChipClick();
                setActiveModal('leaderboard');
              }}
              aria-label="الترتيب"
              className="w-[38px] h-[38px] rounded-full active:scale-90 transition-transform cursor-pointer"
            >
              <img
                src="/assets/games/world-cup/btn_rank.png"
                alt="الترتيب"
                className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChipClick();
                setActiveModal('rules');
              }}
              aria-label="القواعد"
              className="w-[38px] h-[38px] rounded-full active:scale-90 transition-transform cursor-pointer"
            >
              <img
                src="/assets/games/world-cup/btn_rules.png"
                alt="القواعد"
                className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playChipClick();
                setActiveModal('records');
              }}
              aria-label="سجل الرهانات"
              className="w-[38px] h-[38px] rounded-full active:scale-90 transition-transform cursor-pointer"
            >
              <img
                src="/assets/games/world-cup/btn_history.png"
                alt="سجل الرهانات"
                className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
              />
            </button>
          </div>
        </header>

        {/* MIDDLE ARENA */}
        <main className="relative z-10 flex-1 flex flex-col justify-between gap-2 min-h-0">
          <BracketArena
            phase={phase}
            countdown={countdown}
            jackpot={jackpot}
            bracket={bracket}
          />

          <section
            dir="ltr"
            aria-label="جدول الرهان على المنتخبات"
            className="px-2.5 flex-1 flex items-center"
          >
            <div className="w-full rounded-xl border-[1.5px] border-[#96b8ab]/65 bg-[#12332c]/88 shadow-[inset_0_1px_16px_rgba(0,0,0,0.55),0_8px_20px_rgba(0,0,0,0.55)] overflow-hidden grid grid-cols-4 grid-rows-2">
              {orderedGridTeams.map((team, idx) => {
                const userStake = bets[team.id] || 0;
                const mult = resolvedConfig.multipliers[team.id] || team.multiplier;
                const isWinner =
                  bracket !== null &&
                  (phase === 'FINAL' || phase === 'RESULT') &&
                  bracket.champion === team.id;
                const isRightBorder = idx % 4 !== 3;
                const isBottomBorder = idx < 4;

                return (
                  <button
                    key={team.id}
                    ref={(el) => {
                      cellRefs.current[team.id] = el;
                    }}
                    type="button"
                    onClick={() => handlePlaceBet(team.id)}
                    aria-label={`الرهان على ${team.nameAr} بمضاعف X${mult}`}
                    className={`relative flex flex-col items-center justify-center py-2.5 px-1 transition-all duration-150 cursor-pointer active:scale-[0.96] ${
                      isRightBorder ? 'border-r border-white/15' : ''
                    } ${isBottomBorder ? 'border-b border-white/15' : ''} ${
                      isWinner
                        ? 'animate-winner-cell z-10'
                        : userStake > 0
                        ? 'bg-emerald-500/18 shadow-[inset_0_0_14px_rgba(250,204,21,0.38)]'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    {userStake > 0 && !isWinner && (
                      <span className="pointer-events-none absolute inset-0.5 rounded-md border border-yellow-300/65" />
                    )}
                    <img
                      src={team.waveFlag}
                      alt={team.nameAr}
                      className="w-[46px] h-[34px] sm:w-[52px] sm:h-[38px] object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)] mb-1"
                    />
                    <span className="font-digital italic font-bold text-[12.5px] sm:text-[13.5px] text-white tracking-wider leading-tight drop-shadow">
                      X{mult}
                    </span>
                    <div className="mt-1 w-[84%] max-w-[78px] h-[20px] rounded-full bg-black/45 border border-white/10 flex items-center justify-center gap-1 px-1.5">
                      <img
                        src="/assets/games/world-cup/icon_coin.png"
                        alt=""
                        aria-hidden="true"
                        className="w-[14px] h-[14px] object-contain shrink-0"
                      />
                      <span
                        className={`font-digital font-bold text-[11.5px] leading-none truncate ${
                          userStake > 0 ? 'text-[#fde047]' : 'text-[#e5d89a]/85'
                        }`}
                      >
                        {formatCoinsCompact(userStake)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* HISTORY STRIP */}
          <section
            dir="ltr"
            className="mx-2.5 h-[36px] rounded-lg border border-yellow-500/35 bg-black/55 flex items-center overflow-hidden pr-1.5"
          >
            <div
              className="h-full px-3 pr-4 flex items-center justify-center shrink-0"
              style={{
                background: 'linear-gradient(180deg, #5c3a1a 0%, #3d2410 60%, #2a1809 100%)',
                clipPath:
                  'polygon(0 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 0 100%)',
              }}
            >
              <span className="text-[12.5px] font-black text-[#f4c668] whitespace-nowrap drop-shadow">
                السجل
              </span>
            </div>
            <div className="flex-1 flex items-center gap-1.5 overflow-x-hidden py-0.5 pl-1">
              {history.slice(0, 11).map((teamId, idx) => {
                const t = TEAM_MAP[teamId];
                return (
                  <div
                    key={`${teamId}-${idx}`}
                    title={t.nameAr}
                    className={`w-[26px] h-[26px] rounded-full shrink-0 transition-transform ${
                      idx === 0
                        ? 'ring-2 ring-yellow-300 shadow-[0_0_8px_rgba(250,204,21,0.85)] scale-105'
                        : 'opacity-95'
                    }`}
                  >
                    <img
                      src={t.circleFlag}
                      alt={t.nameAr}
                      className="w-full h-full object-contain"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        {/* BOTTOM DOCK */}
        <footer
          dir="ltr"
          className="relative z-20 px-2.5 pt-1.5 pb-2.5 bg-gradient-to-t from-black/80 via-[#071a13]/85 to-transparent flex items-center justify-between gap-1.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.playChipClick();
              showToast(
                `${currentUser.displayName} · أرباح اليوم: ${formatCoinsCompact(userDailyReward)}`
              );
            }}
            aria-label="ملف اللاعب"
            className="w-[48px] h-[48px] sm:w-[52px] sm:h-[52px] rounded-md overflow-hidden shrink-0 active:scale-95 transition-transform cursor-pointer shadow-[0_3px_10px_rgba(0,0,0,0.8)] border border-yellow-400/50"
          >
            <img
              src={currentUser.avatar || '/assets/games/world-cup/avatar_user.png'}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>

          <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-1">
            {CHIPS.map((chip) => {
              const isSelected = selectedChip === chip.value;
              const affordable = displayedBalance >= chip.value;
              return (
                <button
                  key={chip.value}
                  ref={(el) => {
                    chipRefs.current[chip.value] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setSelectedChip(chip.value);
                    soundEngine.playChipClick();
                  }}
                  aria-label={`اختيار شريحة ${chip.label}`}
                  className={`relative w-[48px] h-[50px] sm:w-[52px] sm:h-[54px] transition-all duration-150 cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? '-translate-y-1.5 scale-110 z-10'
                      : 'hover:-translate-y-0.5 opacity-92'
                  } ${!affordable ? 'opacity-55' : ''}`}
                  style={
                    isSelected
                      ? { filter: `drop-shadow(0 0 10px ${chip.glowColor})` }
                      : undefined
                  }
                >
                  <img
                    src={chip.image}
                    alt={chip.label}
                    className="w-full h-full object-contain"
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleRepeatBet}
            className="relative h-[46px] sm:h-[50px] min-w-[84px] sm:min-w-[96px] px-3.5 rounded-full border-2 border-[#d3e2e8] active:scale-95 transition-transform cursor-pointer shrink-0 shadow-[inset_0_2px_4px_rgba(255,255,255,0.85),0_4px_12px_rgba(0,0,0,0.7)] flex items-center justify-center"
            style={{
              background:
                'linear-gradient(180deg, #b8ccd6 0%, #8ba5b2 48%, #738f9d 52%, #9bb2be 100%)',
            }}
          >
            <span className="text-[18px] font-black text-[#1a2b34] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)] whitespace-nowrap">
              كرر
            </span>
          </button>
        </footer>

        {/* FLYING CHIPS */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {flyingChips.map((fc) => (
            <motion.img
              key={fc.id}
              src={fc.chipImage}
              alt=""
              initial={{ x: fc.startX, y: fc.startY, scale: 0.9, opacity: 1 }}
              animate={{
                x: fc.targetX,
                y: fc.targetY,
                scale: [0.95, 0.72, 0.48],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-0 left-0 w-8 h-8 object-contain"
            />
          ))}
        </div>

        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-none absolute top-20 inset-x-4 z-40 flex justify-center"
            >
              <div className="px-4 py-1.5 rounded-full bg-black/85 border border-yellow-400/70 text-[12.5px] font-bold text-yellow-200 shadow-[0_6px_20px_rgba(0,0,0,0.8)] text-center">
                {toastMsg}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {activeModal === 'rules' && <RulesModal onClose={() => setActiveModal('none')} />}
        {activeModal === 'leaderboard' && (
          <LeaderboardModal
            dailyEntries={dailyBoard}
            weeklyEntries={weeklyBoard}
            userDailyReward={userDailyReward}
            userWeeklyReward={userWeeklyReward}
            onClose={() => setActiveModal('none')}
          />
        )}
        {activeModal === 'records' && (
          <RecordsModal records={records} onClose={() => setActiveModal('none')} />
        )}
        {phase === 'RESULT' && lastResultSummary && (
          <RoundResultModal
            roundNumber={lastResultSummary.roundNumber}
            champion={lastResultSummary.champion}
            userBet={lastResultSummary.userBet}
            userWin={lastResultSummary.userWin}
            jackpotWin={lastResultSummary.jackpotWin}
            luckyViewerName={lastResultSummary.luckyViewerName}
            topWinners={lastResultSummary.topWinners}
            secondsLeft={resultSecondsLeft}
            onDismiss={startNextRound}
          />
        )}
      </div>
    </div>
  );
};
