import React, { useEffect, useState } from 'react';

/** Keep the exit transition separate from the real network loading state. */
export function StartupLoader({ active }: { active: boolean }) {
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        if (active) return;
        const timer = window.setTimeout(() => setVisible(false), 450);
        return () => window.clearTimeout(timer);
    }, [active]);
    if (!visible) return null;
    return <div className={`startup-loader${active ? '' : ' is-leaving'}`} role="status" aria-live="polite" aria-label="Загружаем каталог">
        <div className="startup-loader__stage" aria-hidden="true">
            <div className="startup-loader__orbit"/>
            <div className="startup-loader__orbit startup-loader__orbit--inner"/>
            <img className="startup-loader__logo" src="/brand/logo-v2.png" width="2172" height="724" alt="" fetchPriority="high"/>
        </div>
        <div className="startup-loader__track" aria-hidden="true"><span/></div>
        <p>Загружаем каталог<span className="startup-loader__dots" aria-hidden="true"><i/><i/><i/></span></p>
    </div>;
}
