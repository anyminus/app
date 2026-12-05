import '../src/design-tokens.css';import '../src/styles.css';import '../src/design-system.css';import type {Preview} from '@storybook/react';
const viewports=Object.fromEntries([320,390,540,768].map(width=>['phone'+width,{name:width+' px',styles:{width:width+'px',height:(width===320?664:width===768?1024:844)+'px'},type:width===768?'tablet':'mobile'}]));
const preview:Preview={parameters:{layout:'centered',viewport:{viewports},a11y:{manual:false},controls:{expanded:true}}};export default preview;
