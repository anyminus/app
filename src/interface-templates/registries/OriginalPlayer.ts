import type {InterfaceTemplateId} from '../selection';
import {renderDefaultOriginalMiniPlayer} from '../default/OriginalMiniPlayerView';
export const originalMiniPlayerViews:Record<InterfaceTemplateId,typeof renderDefaultOriginalMiniPlayer>={default:renderDefaultOriginalMiniPlayer,tablet:renderDefaultOriginalMiniPlayer,liquid:renderDefaultOriginalMiniPlayer};
