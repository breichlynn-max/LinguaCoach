export type Unit = {id:string;title:string;icon:string;description:string;rows:string[][]};
export type Phrase = {id:string;meaning:string;text:string};
export const units:Unit[];
export const languages:Record<string,{code:string;native:string;flag:string}>;
export function phrases(language:string,unit:Unit):Phrase[];
