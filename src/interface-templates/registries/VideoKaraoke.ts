import type {InterfaceTemplateId} from '../selection';
import {renderDefaultVideoKaraoke} from '../default/VideoKaraokeView';
export const videoKaraokeViews:Record<InterfaceTemplateId,typeof renderDefaultVideoKaraoke>={default:renderDefaultVideoKaraoke,tablet:renderDefaultVideoKaraoke,liquid:renderDefaultVideoKaraoke};
