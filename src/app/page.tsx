import { loadCoupleSpaceContext } from '@/lib/data-loader';
import { RomanticDashboard } from '@/components/dashboard/RomanticDashboard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const context = await loadCoupleSpaceContext();
  const serverNowIso = new Date().toISOString();

  return <RomanticDashboard context={context} initialNowIso={serverNowIso} />;
}
