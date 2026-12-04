// 商店 · 頂列統計（等寬數值 + 結構線分隔）
import { CoinIcon, TowerIcon, LightningIcon } from '@/components/ui/Icons';
import { Rule, TopStat } from '@/components/hl';
import { useTranslation } from '@/i18n';

interface ShopHeaderStatsProps {
  coins: number;
  towerUnlocked: number;
  towerTotal: number;
  skillUnlocked: number;
  skillTotal: number;
}

export function ShopHeaderStats({
  coins, towerUnlocked, towerTotal, skillUnlocked, skillTotal,
}: ShopHeaderStatsProps) {
  const { t } = useTranslation();
  const s = t.shop.toolbar;

  return (
    <div className="flex items-center gap-3">
      <TopStat
        icon={<CoinIcon className="h-3.5 w-3.5" />}
        label={t.shop.balance}
        value={coins.toLocaleString()}
        tone="signal"
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<TowerIcon className="h-3.5 w-3.5" />}
        label={s.tabTowers}
        value={`${towerUnlocked}/${towerTotal}`}
      />
      <Rule vertical className="h-6" />
      <TopStat
        icon={<LightningIcon className="h-3.5 w-3.5" />}
        label={s.tabSkills}
        value={`${skillUnlocked}/${skillTotal}`}
      />
    </div>
  );
}

export default ShopHeaderStats;
