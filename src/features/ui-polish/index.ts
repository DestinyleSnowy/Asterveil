import type { FeatureModule } from '../../core/module';
import { enhanceAccountTables } from '../../site/account-tables';
import { appearancePage } from '../../site/appearance';
import { enhanceContestReview } from '../../site/contest-review';
import { enhanceLeaveSeat } from '../../site/leave-seat';
import { enhanceLogin } from '../../site/login';
import { enhancePlans } from '../../site/plans';
import { enhanceProblemActionTooltips } from '../../site/problem-actions';
import { enhanceProblemTitle } from '../../site/problem-title';
import { enhanceRankingFilters } from '../../site/ranking-filters';
import { enhanceSubmissionCode } from '../../site/submission-code';
import { enhanceVjudgeAccounts } from '../../site/vjudge-accounts';

export default {
  mount({ scope, url, settings }) {
    const page = appearancePage(url);
    if (page === 'leave-seat') return enhanceLeaveSeat(scope);
    if (page === 'login') return enhanceLogin(scope);
    if (page === 'account-vjudge') return enhanceVjudgeAccounts(scope);
    if (page === 'chat') {
      return import('../../site/chat-markdown').then(({ enhanceChatMarkdown }) => {
        if (!scope.signal.aborted) enhanceChatMarkdown(scope);
      });
    }
    if (page === 'contest') return enhanceContestReview(scope, url);
    if (page === 'submission') enhanceSubmissionCode(scope);
    if (page === 'problem') {
      enhanceProblemActionTooltips(scope);
      enhanceProblemTitle(scope);
    }
    if (page === 'plans') enhancePlans(scope);
    if (page === 'account-rankings' && settings.rankingFilterMode === 'classic')
      enhanceRankingFilters(scope, url);
    if (page && ['account', 'account-rankings', 'account-data', 'account-schedule'].includes(page))
      enhanceAccountTables(scope, page, settings.rankingFilterMode);
  },
} satisfies FeatureModule;
