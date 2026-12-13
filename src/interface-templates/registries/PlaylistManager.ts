import type {InterfaceTemplateId} from '../selection';
import {renderDefaultPlaylistManager} from '../default/PlaylistManagerView';
export const playlistManagerViews:Record<InterfaceTemplateId,typeof renderDefaultPlaylistManager>={default:renderDefaultPlaylistManager,tablet:renderDefaultPlaylistManager,liquid:renderDefaultPlaylistManager};
