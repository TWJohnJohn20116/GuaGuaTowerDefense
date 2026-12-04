// 皮膚工坊 · 頂列統計（等寬數值 + 結構線分隔）
import { useTranslation } from '@/i18n';
import { PaletteIcon, CheckIcon, StarIcon } from '@/components/ui/Icons';
import { Rule, TopStat } from '@/components/hl';

interface SkinHeaderStatsProps {
  unlockedCount: number;
  totalCount: number;
  equippedCount: number;
  favoriteCount: number;
}

export function SkinHeaderStats({
  unlockedCount,
  totalCount,
  equippedCount,
  favoriteCount,
}: SkinHeaderStatsProps) {
  const { t } = useTranslation();
  const h = t.skins.headerStats;

  return (
    <div className="flex items-center gap-3">
      <TopStat
        icon={<PaletteIcon className="h-3.5 w-3.5" />}
        label={h.collectionProgress}
        value={`${unlockedCount}/${totalCount}`}
        tone="signal"
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<CheckIcon className="h-3.5 w-3.5" />}
        label={h.equipped}
        value={String(equippedCount)}
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<StarIcon className="h-3.5 w-3.5" />}
        label={h.favorites}
        value={String(favoriteCount)}
      />
    </div>
  );
}

export default SkinHeaderStats;
