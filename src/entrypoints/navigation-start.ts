import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script';
import { setNavigationProgress } from '../site/navigation-progress';
import { resolveSite } from '../site/target';

export default defineUnlistedScript(() => {
  if (resolveSite(new URL(location.href))) setNavigationProgress(true);
});
