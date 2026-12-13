import type {InterfaceTemplateId} from '../selection';
import {renderDefaultShareInviteActions} from '../default/ShareInviteActionsView';
export const shareInviteActionsViews:Record<InterfaceTemplateId,typeof renderDefaultShareInviteActions>={default:renderDefaultShareInviteActions,tablet:renderDefaultShareInviteActions,liquid:renderDefaultShareInviteActions};
