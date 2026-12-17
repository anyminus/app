export type CollectionArtworkSpec = {
  theme: string;
  hero: string;
  subtype: string | null;
  pattern: number | null;
  seed: number;
  dark: string;
  base: string;
  accent: string;
  layout: number;
  motifs: string[];
  x: number;
  y: number;
  rotation: number;
  scale: number;
  rays: {x:number;y:number;r:number}[];
};
export function collectionArtwork(id?:string,title?:string):CollectionArtworkSpec;
