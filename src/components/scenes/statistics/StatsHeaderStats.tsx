// 戰績中心 · 頂列統計（等寬數值 + 結構線分隔）
import { useTranslation } from '@/i18n';
import { TrophyIcon, ChartIcon, ClockIcon } from '@/components/ui/Icons';
import { Rule, TopStat } from '@/components/hl';

interface StatsHeaderStatsProps {
  gamesPlayed: number;
  gamesWon: number;
  winRate: number;
  playtimeLabel: string;
}

export function StatsHeaderStats({
  gamesPlayed,
  gamesWon,
  winRate,
  playtimeLabel,
}: StatsHeaderStatsProps) {
  const { t } = useTranslation();
  const h = t.statistics.headerStats;

  return (
    <div className="flex items-center gap-3">
      <TopStat
        icon={<ChartIcon className="h-3.5 w-3.5" />}
        label={h.totalGames}
        value={gamesPlayed.toLocaleString()}
        tone="signal"
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<TrophyIcon className="h-3.5 w-3.5" />}
        label={h.winRate}
        value={`${winRate.toFixed(1)}%`}
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<TrophyIcon className="h-3.5 w-3.5" />}
        label={h.wins}
        value={gamesWon.toLocaleString()}
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<ClockIcon className="h-3.5 w-3.5" />}
        label={h.totalPlaytime}
        value={playtimeLabel}
      />
    </div>
  );
}

export default StatsHeaderStats;
