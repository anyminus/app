import type {InterfaceTemplateId} from '../selection';
import {renderDefaultAccountSyncStatus} from '../default/AccountSyncStatusView';
export const accountSyncStatusViews:Record<InterfaceTemplateId,typeof renderDefaultAccountSyncStatus>={default:renderDefaultAccountSyncStatus,tablet:renderDefaultAccountSyncStatus,liquid:renderDefaultAccountSyncStatus};
