import type {InterfaceTemplateId} from '../selection';
import {renderDefaultProfilePrivacyNotice} from '../default/ProfilePrivacyNoticeView';
export const profilePrivacyNoticeViews:Record<InterfaceTemplateId,typeof renderDefaultProfilePrivacyNotice>={default:renderDefaultProfilePrivacyNotice,tablet:renderDefaultProfilePrivacyNotice,liquid:renderDefaultProfilePrivacyNotice};
