import type {InterfaceTemplateId} from '../selection';
import {renderDefaultPortraitNotice} from '../default/PortraitNoticeView';
export const portraitNoticeViews:Record<InterfaceTemplateId,typeof renderDefaultPortraitNotice>={default:renderDefaultPortraitNotice,tablet:renderDefaultPortraitNotice,liquid:renderDefaultPortraitNotice};
