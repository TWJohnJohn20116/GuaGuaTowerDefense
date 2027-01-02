/**
 * 圖鑑 · 跳轉 Mod 編輯器波次分頁
 */
import { useModStore } from '@/store/modStore';
import { useShellStore } from '@/store/shellStore';
import { WaterWaveIcon } from '@/components/ui/Icons';
import { Btn } from '@/components/hl';
import { useTranslation } from '@/i18n';

interface EncyclopediaModWaveLinkProps {
  modId?: string;
  waveSetId?: string;
  className?: string;
}

export function EncyclopediaModWaveLink({ modId, waveSetId, className = '' }: EncyclopediaModWaveLinkProps) {
  const { t } = useTranslation();
  const m = t.modEditorExt;
  const mods = useModStore((s) => s.mods);
  const setEditingMod = useModStore((s) => s.setEditingMod);
  const setModEditorFocus = useModStore((s) => s.setModEditorFocus);
  const setWorkshopTab = useModStore((s) => s.setWorkshopTab);
  const setScene = useShellStore((s) => s.setScene);

  if (!modId) return null;
  const mod = mods.find((item) => item.metadata.id === modId);
  if (!mod?.content.waves?.length) return null;

  return (
    <Btn
      variant="ghost"
      size="sm"
      onClick={() => {
        setModEditorFocus({ tab: 'waves', itemId: waveSetId });
        setEditingMod(mod);
        setWorkshopTab('modEditor');
        setScene('workshop');
      }}
      className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--arc-reach)] ${className}`}
    >
      <WaterWaveIcon className="h-3 w-3" />
      {m.ecLinkWaves}
    </Btn>
  );
}
