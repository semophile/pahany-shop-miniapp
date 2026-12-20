import React, { useEffect, useState } from 'react';
import type { Product, ProductList, StoreResponse, StoreSettings } from '../shared/model.ts';
import { formatPrice } from '../shared/model.ts';
import { productLink, purchaseDraft, sellerLink, productSeller } from '../shared/links.ts';
import { api, errorText } from './api.ts';
import { Badge, Field, Icon, Loading, Modal, Notice, Picture } from './ui.tsx';
import { Gallery } from './gallery.tsx';
import { Link, navigate } from './navigation.tsx';
import { getTelegramWebApp, openTelegramUrl } from './telegram.ts';
import { t } from './i18n.ts';

async function warmCatalogCovers(products: Product[], signal: AbortSignal) {
    const sources = products.slice(0, 4).map(p => p.images[0]?.thumbnailUrl).filter(Boolean);
    await Promise.all(sources.map(src => new Promise<void>(resolve => {
        if (signal.aborted) { resolve(); return; }
        const cover = new Image();
        const finish = () => {
            window.clearTimeout(timer);
            cover.onload = null;
            cover.onerror = null;
            signal.removeEventListener('abort', finish);
            resolve();
        };
        const timer = window.setTimeout(finish, 2500);
        cover.onload = finish;
        cover.onerror = finish;
        signal.addEventListener('abort', finish, { once: true });
        cover.src = src;
        if (cover.complete) finish();
    })));
}

const sortOptions = [
    { value: 'newest', label: 'Сначала новые' },
    { value: 'price-asc', label: 'Сначала дешёвые' },
    { value: 'price-desc', label: 'Сначала дорогие' },
];

export function CatalogScreen({ url, store, onReady }: {
    url: URL;
    store: StoreResponse;
    onReady?: () => void;
}) {
    const params = new URLSearchParams(url.search);
    const view = 'available';
    params.set('view', view);
    const sort = sortOptions.find(option => option.value === params.get('sort')) ?? sortOptions[0];
    params.set('sort', sort.value);
    const [data, setData] = useState<ProductList | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(false), [refresh, setRefresh] = useState(0), [query, setQuery] = useState(params.get('q') ?? '');
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [sortOpen, setSortOpen] = useState(false);
    const key = params.toString();
    useEffect(() => {
        const abort = new AbortController();
        setError('');
        setLoading(true);
        setData(null);
        const previous = history.state?.catalogKey === key ? history.state : null;
        const pages = Math.min(20, Math.max(1, Number(previous?.catalogPages) || 1));
        const restoreY = Number(previous?.scrollY) || 0;
        async function load() {
            let result = await api<ProductList>('/api/products?' + key, { signal: abort.signal });
            for (let i = 1; i < pages && result.nextCursor; i++) {
                const next = new URLSearchParams(key);
                next.set('cursor', result.nextCursor);
                const part = await api<ProductList>('/api/products?' + next, { signal: abort.signal });
                result = { products: [...result.products, ...part.products], nextCursor: part.nextCursor };
            }
            await warmCatalogCovers(result.products, abort.signal);
            if (!abort.signal.aborted) {
                setData(result);
                requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, restoreY)));
            }
        }
        void load().catch(e => { if (!abort.signal.aborted)
            setError(errorText(e)); }).finally(() => { if (!abort.signal.aborted)
            { setLoading(false); onReady?.(); } });
        return () => abort.abort();
    }, [key, refresh, onReady]);
    useEffect(() => { setQuery(new URLSearchParams(key).get('q') ?? ''); }, [key]);
    useEffect(() => {
        const committed = new URLSearchParams(key).get('q') ?? '';
        if (query === committed)
            return;
        const timer = window.setTimeout(() => {
            const next = new URLSearchParams(key);
            if (query)
                next.set('q', query);
            else
                next.delete('q');
            next.delete('cursor');
            history.replaceState({ ...history.state, catalogPages: 1, catalogKey: next.toString(), scrollY: 0 }, '');
            navigate('/?' + next.toString(), true);
        }, 300);
        return () => window.clearTimeout(timer);
    }, [key, query]);
    useEffect(() => { const refreshOnFocus = () => { if (document.visibilityState === 'visible')
        setRefresh(x => x + 1); }; document.addEventListener('visibilitychange', refreshOnFocus); return () => document.removeEventListener('visibilitychange', refreshOnFocus); }, []);
    function filter(name: string, value: string) { const next = new URLSearchParams(key); if (value)
        next.set(name, value);
    else
        next.delete(name); next.delete('cursor'); history.replaceState({ ...history.state, catalogPages: 1, catalogKey: next.toString(), scrollY: 0 }, ''); navigate('/?' + next.toString(), true); }
    async function more() { if (!data?.nextCursor)
        return; setLoading(true); setError(''); try {
        const next = new URLSearchParams(key);
        next.set('cursor', data.nextCursor);
        const page = await api<ProductList>('/api/products?' + next);
        setData({ products: [...data.products, ...page.products], nextCursor: page.nextCursor });
        history.replaceState({ ...history.state, catalogKey: key, catalogPages: Math.ceil((data.products.length + page.products.length) / 24) }, '');
    }
    catch (e) {
        setError(errorText(e));
    }
    finally {
        setLoading(false);
    } }
    return <>
 <div className="catalog-toolbar"><form className="search" onSubmit={e => { e.preventDefault(); filter('q', query); }}><Icon name="search"/><input name="q" aria-label={t.search} placeholder="Поиск..." value={query} maxLength={100} onChange={e => setQuery(e.target.value)}/></form><button className="toolbar-button" aria-label="Фильтры" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(v => !v)}><Icon name="settings"/></button><button className="toolbar-button" aria-label="Изменить сортировку" title={sort.label} aria-haspopup="dialog" aria-expanded={sortOpen} onClick={() => setSortOpen(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 6h16M7 12h10M10 18h4"/></svg></button></div>
 <div className="catalog-filters"><label className="category-label" htmlFor="category-filter">КАТЕГОРИЯ</label><select id="category-filter" value={params.get('category') ?? ''} onChange={e => filter('category', e.target.value)}><option value="">Все товары</option>{store.categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select><details open={filtersOpen} onToggle={e => setFiltersOpen(e.currentTarget.open)}><summary>{t.filters}<Icon name="settings" size={17}/></summary><div className="filter-panel"><Field label={t.size}><input value={params.get('size') ?? ''} placeholder={t.allSizes} maxLength={100} onChange={e => filter('size', e.target.value)}/></Field>{params.get('view') === 'catalog' && <Field label={t.all}><select value={params.get('status') ?? ''} onChange={e => filter('status', e.target.value)}><option value="">{t.all}</option><option value="IN_STOCK">{t.inStock}</option><option value="SOLD">SOLD</option></select></Field>}<button type="button" className="button secondary" onClick={() => navigate('/?view=' + view, true)}>{t.reset}</button></div></details></div>
 {sortOpen && <Modal title="Сортировка" onClose={() => setSortOpen(false)}><p className="muted sort-hint">Как показывать товары</p><div className="sort-options">{sortOptions.map(option => <button key={option.value} type="button" className={`sort-choice ${sort.value === option.value ? 'selected' : ''}`} aria-pressed={sort.value === option.value} onClick={() => { filter('sort', option.value); setSortOpen(false); }}><span>{option.label}</span><span className="sort-check" aria-hidden="true">{sort.value === option.value ? '✓' : ''}</span></button>)}</div></Modal>}
 {error && <Notice message={error} retry={() => setRefresh(x => x + 1)}/>}
 {!data && loading && <div className="product-grid" aria-label={t.loading}>{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton"/>)}</div>}
 {data && data.products.length === 0 && <div className="empty-state"><span>00</span><h2>{t.empty}</h2><p>{t.emptyHint}</p></div>}
 <div className="product-grid">{data?.products.map(p => <Link key={p.id} className="product-card" href={'/product/' + p.slug}><div className="card-photo"><Picture src={p.images[0]?.thumbnailUrl} alt={p.images[0]?.alt || p.title}/><Badge sold={p.status === 'SOLD'}/></div><div className="card-body"><p className="card-brand">{p.brand || p.categoryTitle || 'ПАХАНЫ'}</p><h2>{p.title}</h2><div className="card-meta"><strong>{formatPrice(p.priceMinor)}</strong><span>{(p.size || p.sizeOptions.length > 0) && 'Размер: '}{p.size || p.sizeOptions.join(' / ')}</span></div></div></Link>)}</div>
 {data?.nextCursor && <button className="button secondary load-more" disabled={loading} onClick={more}>{loading ? t.loading : t.more}<Icon name="plus"/></button>}
 </>;
}
export function ProductScreen({ slug, store, preview, onReady }: {
    slug: string;
    store: StoreResponse;
    preview?: Product;
    onReady?: () => void;
}) {
    const [p, setP] = useState<Product | null>(preview ?? null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0), [size, setSize] = useState(''), [busy, setBusy] = useState(false), [draft, setDraft] = useState(''), [copyState, setCopyState] = useState(''), [shareError, setShareError] = useState('');
    useEffect(() => { if (preview) {
        setP(preview);
        return;
    } const abort = new AbortController(); setError(''); setP(null); api<Product>('/api/products/' + encodeURIComponent(slug), { signal: abort.signal }).then(setP).catch(e => { if (!abort.signal.aborted)
            setError(errorText(e)); }).finally(() => { if (!abort.signal.aborted) onReady?.(); }); return () => abort.abort(); }, [slug, preview, attempt, onReady]);
    async function buy() { if (!p)
        return; if (p.sizeOptions.length && !size) {
        setError(t.chooseSize);
        return;
    }
    const chatWindow = getTelegramWebApp() ? null : window.open('about:blank', '_blank');
    let chatOpened = false;
    if (chatWindow) chatWindow.opener = null;
    setBusy(true); setError(''); setDraft(''); try {
        const fresh = await api<Product>('/api/products/' + p.slug);
        setP(fresh);
        if (fresh.status === 'SOLD') {
            setError(t.soldNote);
            return;
        }
        if (fresh.priceMinor !== p.priceMinor) {
            setError(t.updatedPrice);
            return;
        }
        const text = purchaseDraft(fresh, store.settings, productLink(fresh, location.origin, store.botUsername), size);
        setDraft(text);
        const chatUrl = sellerLink(productSeller(fresh, store.settings), text);
        if (chatWindow) chatWindow.location.href = chatUrl;
        else if (getTelegramWebApp()) openTelegramUrl(chatUrl);
        chatOpened = true;
    }
    catch (e) {
        setError(errorText(e));
    }
    finally {
        if (chatWindow && !chatOpened) chatWindow.close();
        setBusy(false);
    } }
    async function copy(text: string) { try {
        await navigator.clipboard.writeText(text);
        setCopyState(t.copied);
    }
    catch {
        setCopyState(t.copyFallback);
    } }
    async function share() { if (!p)
        return; const url = productLink(p, location.origin, store.botUsername); try {
        if (navigator.share)
            await navigator.share({ title: p.title, url });
        else {
            await navigator.clipboard.writeText(url);
            setShareError(t.copied);
        }
    }
    catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError'))
            setShareError(url);
    } }
    if (!p)
        return error ? <Notice message={error} retry={() => setAttempt(x => x + 1)}/> : <Loading />;
    return <article className="product-detail"><div className="detail-back"><button type="button" className="text-button" onClick={() => history.state?.kirka ? history.back() : navigate('/')}><span className="reverse"><Icon name="arrow" size={18}/></span>{t.back}</button><span className="eyebrow">{p.brand || 'паханы'}</span></div><div className="detail-layout"><Gallery images={p.images} title={p.title}/><div className="product-info"><div className="row"><span className="eyebrow">{p.categoryTitle || 'Винтажная вещь'}</span><Badge sold={p.status === 'SOLD'}/></div><h1>{p.title}</h1><p className="detail-price">{formatPrice(p.priceMinor)}</p><dl className="properties">{p.size && <div><dt>{t.size}</dt><dd>{p.size}</dd></div>}{p.condition && <div><dt>{t.condition}</dt><dd>{p.condition}</dd></div>}{p.brand && <div><dt>{t.labelBrand}</dt><dd>{p.brand}</dd></div>}</dl>
 {p.sizeOptions.length > 0 && <fieldset className="size-picker"><legend>{t.chooseSize}</legend>{p.sizeOptions.map(s => <label key={s}><input type="radio" name="size" value={s} checked={size === s} onChange={() => setSize(s)} disabled={p.status === 'SOLD'}/><span>{s}</span></label>)}</fieldset>}
 {p.description && <section className="description"><h2>{t.description}</h2><p>{p.description}</p></section>}{error && <Notice message={error}/>}
 <div className="purchase-panel">{p.status === 'SOLD' ? <><p className="sold-banner">SOLD / {t.sold}</p><p className="muted">{t.soldNote}</p><button className="button secondary" onClick={() => openTelegramUrl(productSeller(p, store.settings))}>{t.contact}<Icon name="arrow"/></button></> : <><button className="button primary" disabled={busy || !!preview} onClick={buy}>{busy ? t.loading : t.buy}<Icon name="arrow"/></button><p className="small muted">{t.buyNote}</p></>}<button className="button secondary" onClick={share}><Icon name="share"/>{t.share}</button>{shareError && <p className="small break-word" role="status">{shareError}</p>}</div></div></div>
 {draft && <Modal title={t.draftReady} onClose={() => { setDraft(''); setCopyState(''); }}><p className="muted">{t.buyNote}</p><textarea readOnly value={draft} rows={7} aria-label={t.draftReady} onFocus={e => e.target.select()}/><div className="stack"><a className="button primary" href={sellerLink(productSeller(p, store.settings), draft)} target="_blank" rel="noopener noreferrer" onClick={e => { if (getTelegramWebApp()) {
        e.preventDefault();
        openTelegramUrl(sellerLink(productSeller(p, store.settings), draft));
    } }}>{t.openChat}<Icon name="arrow"/></a><button className="button secondary" onClick={() => copy(draft)}>{t.copy}</button>{copyState && <p role="status">{copyState}</p>}</div></Modal>}
 </article>;
}
export function StoreLinks({ settings }: {
    settings: StoreSettings;
}) { return <nav className="store-links" aria-label={t.contact}>{[[t.channel, settings.channelUrl], [t.reviews, settings.reviewsUrl], [t.contact, settings.managerUrl]].filter(([, url]) => !!url).map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer" onClick={e => { if (getTelegramWebApp()) {
    e.preventDefault();
    openTelegramUrl(url);
} }}>{label}<span aria-hidden="true">{'\u2197'}</span></a>)}</nav>; }


