/** Presentation destinations only. POST handlers, callbacks and downloads keep their original paths. */
export type SettingsGroup = 'business'|'channels'|'assistant'|'books'|'team'|'billing'|'personal';
export const SETTINGS_MOVES: Readonly<Record<string,string>> = {
 '/app/business':'/app/settings/business',
 '/app/business/how-you-sell':'/app/assistant/selling',
 '/app/business/selling':'/app/assistant/selling',
 '/app/business/promises':'/app/assistant/promises',
 '/app/business/ready':'/app/assistant/go-live',
 '/app/business/allowlist':'/app/settings/channels/whatsapp/test-numbers',
 '/app/business/channels':'/app/settings/channels',
 '/app/channels/alerts':'/app/settings/personal/notifications#whatsapp',
 '/app/channels/whatsapp':'/app/settings/channels/whatsapp',
 '/app/channels/whatsapp/connect':'/app/settings/channels/whatsapp/connect',
 '/app/channels/meta':'/app/settings/channels/meta',
 '/app/channels/email':'/app/settings/channels/email',
 '/app/channels/chat':'/app/settings/channels/chat',
 '/app/channels/telegram':'/app/settings/channels/telegram',
 '/app/channels/tiktok':'/app/settings/channels/tiktok',
 '/app/help/meta':'/app/settings/channels/meta/help',
 '/app/onboarding/technical':'/app/settings/channels/technical',
 '/app/settings/profile':'/app/settings/business/profile',
 '/app/settings/closures':'/app/settings/business/hours',
 '/app/settings/rate':'/app/settings/business/currency',
 '/app/settings/terms':'/app/assistant/selling#terms',
 '/app/settings/samples':'/app/assistant/selling#samples',
 '/app/settings/data':'/app/settings/business/data',
 '/app/settings/forbidden':'/app/assistant/promises#words',
 '/app/assistant/words':'/app/assistant/promises#words',
 '/app/assistant/permissions/alone':'/app/assistant/permissions',
 '/app/settings/people':'/app/settings/team',
 '/app/settings/account':'/app/settings/personal/account',
 '/app/settings/language':'/app/settings/personal/account#language',
 '/app/settings/alerts':'/app/settings/personal/notifications',
 '/app/settings/advisor-history':'/app/settings/personal/advisor-history',
 '/app/settings/setup':'/app/settings',
 '/app/assistant/permissions/next':'/app/assistant/permissions#progress',
 '/app/assistant/permissions/replies':'/app/assistant/permissions#reply-types',
 '/app/assistant/permissions/one-kind':'/app/assistant/permissions#reply-types',
};
export function settingsDestination(path:string):string|null {
 if(SETTINGS_MOVES[path])return SETTINGS_MOVES[path]!;
 const selling=/^\/app\/business\/selling\/([a-z_]+)(\/confirm)?$/.exec(path);
 return selling?'/app/assistant/selling/'+selling[1]!.replaceAll('_','-')+(selling[2]??''):null;
}
export function settingsHref(path:string):string {
 if(!path.startsWith('/app/')||path.includes('\\'))return path;
 const u=new URL(path,'http://nomi.local'),target=settingsDestination(u.pathname);
 if(!target)return path;
 const next=new URL(target,u.origin);
 next.search=u.search;
 if(!next.hash)next.hash=u.hash;
 if(u.pathname==='/app/settings/people'&&u.hash==='#assistants')return '/app/assistant/name'+u.search+'#assistants';
 return next.pathname+next.search+next.hash;
}
/**
 * Jury fix E12 (rule 139): one address prefix per area. The assistant's own pages (Reply permissions, its name, its
 * promises, How you sell) were under Settings' addresses while their menu was the Assistant's; they live under
 * /app/assistant now. An address of before answers with where it went: a page by a lasting redirect, a form posted
 * from a page drawn before the move by 308, method and fields kept.
 */
const ASSISTANT_MOVES: readonly (readonly [string, string])[] = [
 ['/app/settings/'+'assistant/name', '/app/assistant/name'],
 ['/app/settings/'+'assistant/promises', '/app/assistant/promises'],
 ['/app/settings/'+'assistant/words', '/app/assistant/words'],
 ['/app/settings/'+'business/selling', '/app/assistant/selling'],
 ['/app/settings/'+'assistant', '/app/assistant/permissions'],
];
/** The prefixes an address of before may start with, for the redirects' routes. */
export const ASSISTANT_OLD_PREFIXES: readonly string[] = ['/app/settings/'+'assistant', '/app/settings/'+'business/selling'];
/** Where an address of before went, or null when it is not one. */
export function assistantMoved(path:string):string|null {
 const [bare, rest=''] = [path.replace(/[?#].*$/,''), /[?#].*$/.exec(path)?.[0]];
 for(const [from,to] of ASSISTANT_MOVES)if(bare===from||bare.startsWith(from+'/'))return to+bare.slice(from.length)+rest;
 return null;
}
/** Old command refusals still select their subject, without turning commands into navigable GETs. */
export function settingsGroup(path:string):SettingsGroup|null {
 const p=settingsHref(path).split(/[?#]/)[0]!;
 if(/^\/app\/assistant\/(?:permissions|name|promises|words)(?:\/|$)/.test(p))return 'assistant';
 if(/^\/app\/assistant\/selling(?:\/|$)/.test(p))return 'business';
 if(/^\/app\/settings\/apps(?:\/|$)/.test(p))return 'channels';
 if(p.startsWith('/app/settings/people/assistants'))return 'assistant';
 for(const group of ['business','channels','assistant','books','team','billing','personal'] as const)
  if(p==='/app/settings/'+group||p.startsWith('/app/settings/'+group+'/'))return group;
 if(/^\/app\/settings\/(?:profile|closures|rate|terms|samples|data)(?:\/|$)/.test(p))return 'business';
 if(/^\/app\/settings\/forbidden(?:\/|$)/.test(p))return 'assistant';
 if(/^\/app\/settings\/people(?:\/|$)/.test(p))return 'team';
 if(/^\/app\/settings\/(?:account|language|alerts|advisor-history)(?:\/|$)/.test(p))return 'personal';
 if(p.startsWith('/app/business/'))return /\/(?:promises|ready)(?:\/|$)/.test(p)?'assistant':p.includes('/allowlist')?'channels':'business';
 if(p.startsWith('/app/channels/'))return p.startsWith('/app/channels/alerts')?'personal':'channels';
 return null;
}
/**
 * Rule 158 (the owner, 2026-12-10): `/app/assistant` was the assistant's own page. It is gone; its address, and every
 * door that led to it, opens the Settings menu at the assistant's groups.
 */
export const ASSISTANT_PAGE_NOW = '/app/settings#assistant';
