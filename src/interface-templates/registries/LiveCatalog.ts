import type {InterfaceTemplateId} from '../selection';
import {renderDefaultLiveCatalog} from '../default/LiveCatalogView';
export const liveCatalogViews:Record<InterfaceTemplateId,typeof renderDefaultLiveCatalog>={default:renderDefaultLiveCatalog,tablet:renderDefaultLiveCatalog,liquid:renderDefaultLiveCatalog};
