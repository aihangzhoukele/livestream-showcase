export type Page = 'home'|'paper'|'grade'|'plan'|'quiz'|'mistakes'|'schedule'|'students'|'history'|'settings'
export type Student = {id:string; name:string; number:string; gender?:string; note?:string; group?:string}
export type Lesson = {id:string; day:number; period:number; subject:string; teacher:string; room:string; start:string; end:string} // Monday = 1 Sunday = 7, HH:mm
export type Mistake = {id:string; studentId:string; question:string; answer:string; correct:string; topic:string; reason:string; createdAt:number; mastered?:boolean} // studentId may be '' for whole class
export type Deck = {topic:string;meta:string;parts:{title:string;body:string}[];cards:{title:string;body:string}[]}
export type Task = {id:string; page:Page; title:string; text:string; createdAt:number; deck?:Deck; worksheet?:string; results?:string; status?:'待复核'|'已完成'|'草稿'}
export type ClassData = {id:string; name:string; students:Student[]; lessons:Lesson[]; mistakes:Mistake[]; tasks:Task[]}
export type DeskProps = {
 page:Page; data:ClassData; teacher:string; subject:string;
 update:(patch:Partial<ClassData>)=>void;
 addTask:(t:Pick<Task,'page'|'title'|'text'|'status'|'deck'|'worksheet'|'results'>)=>void;
 go:(p:Page)=>void; toast:(message:string)=>void;
 ai:(prompt:string,json?:boolean)=>Promise<string>; // rejects with Chinese message if error, json=true returns JSON string
 aiReady:boolean;
}
export const uid=()=>globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36)+Math.random().toString(36).slice(2))
