import type {InterfaceTemplateId} from '../selection';
import {renderDefaultRouteDiagnosticsSettings} from '../default/RouteDiagnosticsSettingsView';
import {renderDefaultPlayerRouteDiagnostics} from '../default/PlayerRouteDiagnosticsView';
export const routeDiagnosticsSettingsViews:Record<InterfaceTemplateId,typeof renderDefaultRouteDiagnosticsSettings>={default:renderDefaultRouteDiagnosticsSettings};
export const playerRouteDiagnosticsViews:Record<InterfaceTemplateId,typeof renderDefaultPlayerRouteDiagnostics>={default:renderDefaultPlayerRouteDiagnostics};
