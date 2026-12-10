import { AppStoreButtons } from '@/components/ui/AppStoreButtons';
import type { AppStoreLinks } from '@/lib/pc-access/app-store-links';

/** QR 밑 그 과목 앱의 스토어 단추. 공개 스토어가 하나도 없으면 아무것도 그리지 않는다. */
export function QrAppDownload({ links, appName, className = '' }: {
  links: AppStoreLinks | undefined; appName: string | null | undefined; className?: string;
}) {
  if (!links || (!links.ios && !links.android)) return null;
  const name = appName ?? '봄기출';
  return <div className={`grid justify-items-center gap-2 ${className}`} data-qr-app-download>
    <p className="text-center text-[13px] font-semibold text-smoke">{name} 앱 받기</p>
    <AppStoreButtons links={links} appName={name} size="sm" className="justify-center !gap-2"/>
  </div>;
}
