import {createContext} from 'react';
// App-level authorization prompt; the renderer never decides whether to log in.
export const FeedbackAuthContext=createContext<((trackId:string)=>void)|null>(null);
