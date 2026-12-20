import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { StoreResponse } from '../shared/model.ts';
import { parseLaunch } from '../shared/links.ts';
import { api, errorText } from './api.ts';
import { CatalogScreen, ProductScreen } from './storefront.tsx';
import { Icon, Loading, Notice } from './ui.tsx';
import { Link, navigate, useLocation } from './navigation.tsx';
import { getTelegramWebApp, haptic, initializeTelegram, openTelegramUrl } from './telegram.ts';
import { StartupLoader } from './startup-loader.tsx';

const AdminScreen = lazy(() => import('./admin.tsx').then(m => ({ default: m.AdminScreen })));
export function App() {
 const url = useLocation();
 const [store, setStore] = useState<StoreResponse | null>(null), [error, setError] = useState(''), [reload, setReload] = useState(0);
 const reviews = url.pathname === '/reviews', admin = url.pathname.startsWith('/admin');
 const slug = url.pathname.startsWith('/product/') ? url.pathname.slice(9) : '';
 const [bootReady, setBootReady] = useState(false);
 const finishBoot = useCallback(() => setBootReady(true), []);
 useEffect(() => { if (error || (store && (reviews || admin))) finishBoot(); }, [error, store, reviews, admin, finishBoot]);
 useEffect(() => { document.title = 'Паханы'; document.documentElement.dataset.theme = 'dark'; return initializeTelegram(); }, []);
 useEffect(() => { const launch = parseLaunch(location.search); if (location.pathname === '/') { if (launch.slug) navigate('/product/' + launch.slug, true); else if (launch.admin) navigate('/admin', true); } }, []);
 useEffect(() => { const abort = new AbortController(); setError(''); api<StoreResponse>('/api/store', { signal: abort.signal }).then(setStore).catch(e => { if (!abort.signal.aborted) setError(errorText(e)); }); return () => abort.abort(); }, [reload]);
 useEffect(() => { const app = getTelegramWebApp(); const back = () => navigate('/'); if (slug || reviews || admin) { app?.BackButton.show(); app?.BackButton.onClick(back); } else app?.BackButton.hide(); return () => app?.BackButton.offClick(back); }, [slug, reviews, admin]);
 const pending = error ? <Notice message={error} retry={() => setReload(n => n + 1)}/> : <Loading/>;
 return <><StartupLoader active={!bootReady}/><div inert={!bootReady} className={`pahany site-shell customer-shell${bootReady ? ' is-ready' : ' is-starting'}`} onClick={e => { if ((e.target as HTMLElement).closest('button,a,summary')) haptic(); }}>
 <header className="pahany-header"><Link href="/" aria-label="Паханы — наличие"><img src="/brand/logo-v2.png" alt="паханы" width="2172" height="724" fetchPriority="high"/></Link></header>
 <main id="main" key={reviews ? 'reviews' : admin ? 'admin' : slug || 'catalog'}>{reviews ? !store ? pending : <section className="pahany-contacts"><h1>Отзывы</h1>{[['Отзывы', 'reviews-v2', store?.settings.reviewsUrl], ['Менеджер', 'manager', store?.settings.managerUrl], ['Канал', 'channel', store?.settings.channelUrl]].map(([label, image, href]) => <button key={image} className="contact-tile" disabled={!href} onClick={() => href && openTelegramUrl(href)}><img src={'/brand/' + image + '.png'} alt=""/><span>{label}<Icon name="arrow" size={24}/></span>{!href && <small>Ссылка скоро появится</small>}</button>)}</section> : !store ? pending : admin ? <Suspense fallback={<Loading/>}><AdminScreen store={store} onStoreChanged={() => setReload(n => n + 1)}/></Suspense> : slug ? <ProductScreen key={slug} slug={slug} store={store} onReady={finishBoot}/> : <CatalogScreen url={url} store={store} onReady={finishBoot}/> }</main>
 {!admin && <nav className={`bottom-nav${reviews ? ' showing-reviews' : ''}`} aria-label="Основная навигация"><Link href="/" aria-current={!reviews ? 'page' : undefined}><Icon name="bag"/><span>Наличие</span></Link><Link href="/reviews" aria-current={reviews ? 'page' : undefined}><Icon name="message"/><span>Отзывы</span></Link></nav>}
 </div></>;
}
