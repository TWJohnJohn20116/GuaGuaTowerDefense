// 天賦樹 · 頂列統計（等寬數值 + 結構線分隔）
import { useTranslation } from '@/i18n';
import { TreeIcon, SparklesIcon, CoinIcon } from '@/components/ui/Icons';
import { Rule, TopStat } from '@/components/hl';

interface TalentHeaderStatsProps {
  talentPoints: number;
  totalSpentPoints: number;
  totalEarnedPoints: number;
}

export function TalentHeaderStats({
  talentPoints, totalSpentPoints, totalEarnedPoints,
}: TalentHeaderStatsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <TopStat
        icon={<SparklesIcon className="h-3.5 w-3.5" />}
        label={t.talent.availablePoints}
        value={talentPoints}
        tone="signal"
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<CoinIcon className="h-3.5 w-3.5" />}
        label={t.talent.invested}
        value={totalSpentPoints}
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<TreeIcon className="h-3.5 w-3.5" />}
        label={t.talent.totalEarned}
        value={totalEarnedPoints}
      />
    </div>
  );
}

export default TalentHeaderStats;
